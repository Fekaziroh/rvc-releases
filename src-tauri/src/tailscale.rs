//! Tailscale como rede (no lugar do Radmin): a pessoa instala e entra na conta; o app só lê o IP dele
//! (100.x) e os outros PCs da mesma rede pelo `tailscale status --json`. O Tailscale não repassa broadcast,
//! então a presença vai um a um para cada PC que ele mostra online.

use serde_json::Value;
use std::net::Ipv4Addr;
use std::os::windows::process::CommandExt;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;

const SEM_JANELA: u32 = 0x0800_0000;

pub static MEU: Mutex<Option<Ipv4Addr>> = Mutex::new(None);
pub static PARES: Mutex<Vec<Ipv4Addr>> = Mutex::new(Vec::new());
/// estado do Tailscale ("Running", "NeedsLogin", "Stopped"...)
pub static ESTADO: Mutex<String> = Mutex::new(String::new());

fn exe() -> PathBuf {
    PathBuf::from(std::env::var("ProgramFiles").unwrap_or_else(|_| r"C:\Program Files".into())).join("Tailscale").join("tailscale.exe")
}
pub fn instalado() -> bool {
    exe().exists()
}

/// 100.64.0.0/10: a faixa que o Tailscale usa.
pub fn contem(ip: &Ipv4Addr) -> bool {
    let o = ip.octets();
    o[0] == 100 && (o[1] & 0xC0) == 64
}

fn ipv4s(v: &Value) -> impl Iterator<Item = Ipv4Addr> + '_ {
    v["TailscaleIPs"].as_array().into_iter().flatten().filter_map(|x| x.as_str()?.parse::<Ipv4Addr>().ok()).filter(contem)
}

/// `tailscale status --json`, desistindo depois de 3 s (o serviço travado não segura a rede do app).
fn status() -> Option<Vec<u8>> {
    use std::io::Read;
    let mut c = Command::new(exe()).args(["status", "--json"]).creation_flags(SEM_JANELA)
        .stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::null()).spawn().ok()?;
    let mut saida = c.stdout.take()?;
    let leitor = std::thread::spawn(move || { let mut b = Vec::new(); let _ = saida.read_to_end(&mut b); b });
    let ini = std::time::Instant::now();
    loop {
        match c.try_wait() {
            Ok(Some(_)) => return leitor.join().ok(),
            Ok(None) if ini.elapsed() < std::time::Duration::from_secs(3) => std::thread::sleep(std::time::Duration::from_millis(30)),
            _ => { let _ = c.kill(); let _ = c.wait(); return None; }
        }
    }
}

/// Lê o estado, o meu IP e os PCs online (a cada ~10 s, só com o Tailscale instalado).
pub fn atualizar() {
    let j = status().and_then(|s| serde_json::from_slice::<Value>(&s).ok());
    let Some(j) = j else {
        *MEU.lock().unwrap() = None;
        PARES.lock().unwrap().clear();
        return;
    };
    let rodando = j["BackendState"] == "Running";
    *ESTADO.lock().unwrap() = j["BackendState"].as_str().unwrap_or("").chars().take(24).collect();
    let meu = if rodando { ipv4s(&j["Self"]).next() } else { None };
    *MEU.lock().unwrap() = meu;
    let pares = match (meu, j["Peer"].as_object()) {
        (Some(_), Some(p)) => p.values().filter(|x| x["Online"] == true).flat_map(ipv4s).take(64).collect(),
        _ => Vec::new(),
    };
    *PARES.lock().unwrap() = pares;
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn faixa_e_json() {
        assert!(contem(&"100.101.102.103".parse().unwrap()));
        assert!(!contem(&"100.128.0.1".parse().unwrap()) && !contem(&"26.1.2.3".parse().unwrap()));
        let j: Value = serde_json::json!({ "TailscaleIPs": ["100.64.1.2", "fd7a:115c:a1e0::1"] });
        assert_eq!(ipv4s(&j).collect::<Vec<_>>(), vec!["100.64.1.2".parse::<Ipv4Addr>().unwrap()]);
    }
}
