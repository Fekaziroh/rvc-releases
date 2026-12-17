//! Rede sem o Radmin (Conexão > Só IPv6): presença e combinação (sinalização) pelo IPv6 da internet,
//! num socket UDP só. Os dois lados mandam presença um para o outro a cada 2,5 s pela mesma porta, e é isso que
//! faz o roteador de cada um deixar entrar o que vem do outro (por TCP o roteador barraria).
//! A combinação vai em pedaços numerados; quem recebe confirma, e quem manda repete até a confirmação chegar.
use std::collections::{HashMap, VecDeque};
use std::net::{IpAddr, Ipv6Addr, SocketAddr, UdpSocket};
use std::sync::mpsc::{channel, sync_channel, Sender, SyncSender, TrySendError};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter};

use crate::live_udp::ipv6_da_internet;

const PEDACO: usize = 1100;
const T_SINAL: u8 = 1;
const T_OK: u8 = 2;

pub struct Rede6 {
    /// IP público: ligado quando a pessoa sai do modo (o laço de leitura para e o socket fecha)
    pub parar: Arc<std::sync::atomic::AtomicBool>,
    pub sock: Arc<UdpSocket>,
    pub porta: u16,
    saidas: Mutex<HashMap<SocketAddr, SyncSender<String>>>,
}

type Esperas = Mutex<HashMap<(SocketAddr, u32), Sender<()>>>;
static ESPERAS: OnceLock<Esperas> = OnceLock::new();
fn esperas() -> &'static Esperas {
    ESPERAS.get_or_init(Default::default)
}

/// Abre a primeira porta livre de 47800 a 47819 no IPv6 (cada cópia do app no mesmo PC fica com a sua).
pub fn abrir(app: AppHandle, max_udp: usize, max_sinal: usize) -> Option<Arc<Rede6>> {
    for porta in 47800..47820 {
        let Ok(s) = crate::live_udp::socket_udp(SocketAddr::new(IpAddr::V6(Ipv6Addr::UNSPECIFIED), porta)) else { continue };
        let _ = s.set_read_timeout(Some(Duration::from_secs(1))); // para conferir o parar
        let sock = Arc::new(s);
        let s2 = sock.clone();
        let parar = Arc::new(std::sync::atomic::AtomicBool::new(false));
        let p2 = parar.clone();
        thread::spawn(move || ouvir(app, s2, max_udp, max_sinal, p2));
        return Some(Arc::new(Rede6 { parar, sock, porta, saidas: Mutex::new(HashMap::new()) }));
    }
    None
}

/// IP público (IPv4 da internet, sem VPN): abre um socket, pergunta ao STUN por qual IP:porta ele aparece
/// e passa a ouvir. Funciona com IP fixo ou público e roteador comum; atrás de CGNAT, em geral não.
// Escuta em todas as interfaces (exceção à regra do Radmin: o IP público não é do Radmin); fecha ao sair do modo.
// shortcut: o IP:porta é lido uma vez ao abrir; se o roteador trocar, só volta ao reabrir o app
pub fn abrir4(app: AppHandle, max_udp: usize, max_sinal: usize) -> Option<(Arc<Rede6>, std::net::SocketAddrV4)> {
    for porta in 47830..47850 {
        let Ok(s) = crate::live_udp::socket_udp(SocketAddr::new(IpAddr::V4(std::net::Ipv4Addr::UNSPECIFIED), porta)) else { continue };
        let fora = crate::live_udp::mapeado(&s)?;
        let _ = s.set_read_timeout(Some(Duration::from_secs(1))); // para conferir o parar
        let sock = Arc::new(s);
        let s2 = sock.clone();
        let parar = Arc::new(std::sync::atomic::AtomicBool::new(false));
        let p2 = parar.clone();
        thread::spawn(move || ouvir(app, s2, max_udp, max_sinal, p2));
        return Some((Arc::new(Rede6 { parar, sock, porta: fora.port(), saidas: Mutex::new(HashMap::new()) }), fora));
    }
    None
}

impl Rede6 {
    /// Manda uma mensagem de combinação; as de um mesmo destino saem na ordem.
    pub fn enviar(&self, dest: SocketAddr, msg: String) {
        let mut s = self.saidas.lock().unwrap();
        if s.len() > 200 && !s.contains_key(&dest) {
            s.clear(); // destinos antigos: as filas terminam o que têm e as threads saem
        }
        let tx = s.entry(dest).or_insert_with(|| saida(self.sock.clone(), dest));
        // fila com limite: destino offline não acumula mensagens sem fim
        if let Err(TrySendError::Disconnected(m)) = tx.try_send(msg) {
            let novo = saida(self.sock.clone(), dest);
            let _ = novo.try_send(m);
            s.insert(dest, novo);
        }
    }
}

fn pacote(tipo: u8, id: u32, extra: &[u8]) -> Vec<u8> {
    let mut p = Vec::with_capacity(5 + extra.len());
    p.push(tipo);
    p.extend_from_slice(&id.to_le_bytes());
    p.extend_from_slice(extra);
    p
}

fn saida(sock: Arc<UdpSocket>, dest: SocketAddr) -> SyncSender<String> {
    let (tx, rx) = sync_channel::<String>(256);
    thread::spawn(move || {
        let mut id = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.subsec_nanos()).unwrap_or(1);
        // destino que não respondeu: as próximas tentam pouco, até uma dar certo (não acumula fila por minutos)
        let mut sem_resposta = false;
        for msg in rx {
            id = id.wrapping_add(1);
            let partes: Vec<&[u8]> = msg.as_bytes().chunks(PEDACO).collect();
            let total = partes.len() as u16;
            let (atx, arx) = channel();
            esperas().lock().unwrap().insert((dest, id), atx);
            let mut ok = false;
            for tentativa in 0..if sem_resposta { 2 } else { 8 } {
                for (i, p) in partes.iter().enumerate() {
                    let mut extra = Vec::with_capacity(4 + p.len());
                    extra.extend_from_slice(&(i as u16).to_le_bytes());
                    extra.extend_from_slice(&total.to_le_bytes());
                    extra.extend_from_slice(p);
                    let _ = sock.send_to(&pacote(T_SINAL, id, &extra), dest);
                    if i % 32 == 31 {
                        thread::sleep(Duration::from_millis(2)); // mensagem grande (foto): não solta tudo de uma vez
                    }
                }
                if arx.recv_timeout(Duration::from_millis(300 * (tentativa + 1).min(3) as u64)).is_ok() {
                    ok = true;
                    break;
                }
            }
            esperas().lock().unwrap().remove(&(dest, id));
            sem_resposta = !ok;
        }
    });
    tx
}

fn ouvir(app: AppHandle, sock: Arc<UdpSocket>, max_udp: usize, max_sinal: usize, parar: Arc<std::sync::atomic::AtomicBool>) {
    // do tamanho da maior presença: com 2 KB, um anúncio maior (bio, coleção, tags) era cortado e a pessoa sumia
    let mut buf = vec![0u8; max_udp.max(PEDACO + 9) + 1];
    let mut contagem: HashMap<IpAddr, (Instant, u32)> = HashMap::new();
    let mut montando: HashMap<(SocketAddr, u32), (Instant, Vec<Option<Vec<u8>>>)> = HashMap::new();
    let mut feitos: HashMap<SocketAddr, VecDeque<u32>> = HashMap::new();
    loop {
        // erros do Windows (porta do outro lado fechada) chegam como erro de leitura: só ignora
        if parar.load(std::sync::atomic::Ordering::Relaxed) {
            return;
        }
        let Ok((n, de)) = sock.recv_from(&mut buf) else { continue };
        let da_internet = match de {
            SocketAddr::V6(d6) => ipv6_da_internet(d6.ip()),
            SocketAddr::V4(d4) => crate::previa::publico(&IpAddr::V4(*d4.ip())),
        };
        if n == 0 || !da_internet {
            continue;
        }
        // enxurrada de um mesmo endereço não passa (uma foto tem algumas centenas de pedaços)
        let agora = Instant::now();
        // IPv6: conta pela rede /64 (quem quer inundar troca de endereço dentro dela)
        let chave = match de.ip() {
            IpAddr::V6(v) => { let s = v.segments(); IpAddr::V6(Ipv6Addr::new(s[0], s[1], s[2], s[3], 0, 0, 0, 0)) }
            ip => ip,
        };
        let e = contagem.entry(chave).or_insert((agora, 0));
        if agora.duration_since(e.0) > Duration::from_secs(1) {
            *e = (agora, 0);
        }
        e.1 += 1;
        if e.1 > 1500 {
            continue;
        }
        if contagem.len() > 1024 {
            contagem.clear();
        }
        let ip = de.ip().to_string();
        match buf[0] {
            b'{' if n <= max_udp => {
                let Ok(mut v) = serde_json::from_slice::<Value>(&buf[..n]) else { continue };
                if v.get("app").and_then(|a| a.as_str()) != Some("sala") || !v.is_object() {
                    continue;
                }
                // a porta é a de onde veio (a combinação volta para ela), não a que o pacote diz
                v["porta"] = json!(de.port());
                let _ = app.emit("presenca", json!({ "ip": ip, "dados": v }));
            }
            T_SINAL if n > 9 => {
                let id = u32::from_le_bytes([buf[1], buf[2], buf[3], buf[4]]);
                let idx = u16::from_le_bytes([buf[5], buf[6]]) as usize;
                let total = u16::from_le_bytes([buf[7], buf[8]]) as usize;
                if total == 0 || idx >= total || total * PEDACO > max_sinal + PEDACO {
                    continue;
                }
                let ok = pacote(T_OK, id, &[]);
                // repetida (a confirmação se perdeu): só confirma de novo
                if feitos.get(&de).is_some_and(|f| f.contains(&id)) {
                    let _ = sock.send_to(&ok, de);
                    continue;
                }
                if montando.len() > 64 {
                    montando.retain(|_, (t, _)| t.elapsed() < Duration::from_secs(10));
                    if montando.len() > 64 {
                        continue;
                    }
                }
                let m = montando.entry((de, id)).or_insert_with(|| (agora, vec![None; total]));
                if m.1.len() != total {
                    continue;
                }
                m.1[idx] = Some(buf[9..n].to_vec());
                if m.1.iter().any(|p| p.is_none()) {
                    continue;
                }
                let (_, partes) = montando.remove(&(de, id)).unwrap();
                let tudo: Vec<u8> = partes.into_iter().flatten().flatten().collect();
                let f = feitos.entry(de).or_default();
                f.push_back(id);
                if f.len() > 64 {
                    f.pop_front();
                }
                if feitos.len() > 256 {
                    feitos.clear();
                }
                let _ = sock.send_to(&ok, de);
                let Ok(msg) = String::from_utf8(tudo) else { continue };
                if msg.len() > max_sinal || msg.contains('\n') || msg.starts_with("ARQ ") {
                    continue;
                }
                let _ = app.emit("sinal", json!({ "ip": ip, "msg": msg }));
            }
            T_OK if n >= 5 => {
                let id = u32::from_le_bytes([buf[1], buf[2], buf[3], buf[4]]);
                if let Some(tx) = esperas().lock().unwrap().remove(&(de, id)) {
                    let _ = tx.send(());
                }
            }
            _ => {}
        }
    }
}
