//! Coisas do Windows que não são voz nem tela:
//! - registro de eventos e erros em arquivo (para diagnosticar travamentos);
//! - marca de "o app fechou sozinho" (pânico ou sessão que não terminou direito);
//! - uma instância só por perfil (abrir de novo traz a janela que já está aberta);
//! - abrir junto com o Windows;
//! - tempo sem mexer no PC (para o status "Ausente" automático).
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

use windows::core::{HSTRING, PCWSTR};
use windows::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HANDLE};
use windows::Win32::System::Registry::*;
use windows::Win32::System::SystemInformation::{GetLocalTime, GetTickCount};
use windows::Win32::System::Threading::{CreateEventW, SetEvent, WaitForSingleObject, INFINITE};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};

const MAX_LOG: u64 = 1024 * 1024;

struct Log {
    arquivo: PathBuf,
    pasta: PathBuf,
}
static LOG: OnceLock<Mutex<Log>> = OnceLock::new();

fn agora() -> String {
    let t = unsafe { GetLocalTime() };
    format!(
        "{:04}-{:02}-{:02} {:02}:{:02}:{:02}.{:03}",
        t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond, t.wMilliseconds
    )
}

/// Começa o registro em `pasta/rvc-<perfil>.log`. Devolve o que ficou da última vez:
/// a mensagem do travamento (se o app travou) e se a sessão anterior não fechou direito.
pub fn iniciar_log(pasta: &Path, perfil: &str) -> (Option<String>, bool) {
    let _ = fs::create_dir_all(pasta);
    let arquivo = pasta.join(format!("rvc-{perfil}.log"));
    // arquivo grande: guarda o anterior como .old e começa outro
    if fs::metadata(&arquivo).map(|m| m.len() > MAX_LOG).unwrap_or(false) {
        let _ = fs::rename(&arquivo, pasta.join(format!("rvc-{perfil}.old.log")));
    }
    let travou_arq = pasta.join(format!("travou-{perfil}.txt"));
    let aberta_arq = pasta.join(format!("aberto-{perfil}.txt"));
    let travou = fs::read_to_string(&travou_arq).ok();
    let _ = fs::remove_file(&travou_arq);
    let fechou_mal = aberta_arq.exists();
    let _ = fs::write(&aberta_arq, agora());
    let _ = LOG.set(Mutex::new(Log { arquivo, pasta: pasta.to_path_buf() }));

    // pânico em qualquer parte do lado Rust: vai para o registro e deixa a marca para a próxima abertura
    let perfil2 = perfil.to_string();
    let anterior = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let onde = info.location().map(|l| format!("{}:{}", l.file(), l.line())).unwrap_or_default();
        let msg = info
            .payload()
            .downcast_ref::<&str>()
            .map(|s| s.to_string())
            .or_else(|| info.payload().downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "?".into());
        let fio = std::thread::current().name().unwrap_or("sem nome").to_string();
        let texto = format!("PÂNICO na linha {onde} (thread {fio}): {msg}");
        registrar("erro", &texto);
        if let Some(l) = LOG.get() {
            if let Ok(l) = l.lock() {
                let _ = fs::write(l.pasta.join(format!("travou-{perfil2}.txt")), format!("{} {texto}", agora()));
            }
        }
        anterior(info);
    }));
    registrar("info", &format!("RVC! {} aberto (perfil {perfil})", env!("CARGO_PKG_VERSION")));
    if fechou_mal {
        registrar("aviso", "a sessão anterior não fechou direito");
    }
    (travou, fechou_mal)
}

/// Saída normal: tira a marca de "aberto".
pub fn fechar_log(perfil: &str) {
    registrar("info", "fechado");
    if let Some(l) = LOG.get() {
        if let Ok(l) = l.lock() {
            let _ = fs::remove_file(l.pasta.join(format!("aberto-{perfil}.txt")));
        }
    }
}

pub fn registrar(nivel: &str, texto: &str) {
    let Some(l) = LOG.get() else { return };
    let Ok(l) = l.lock() else { return };
    let texto: String = texto.chars().take(2000).collect::<String>().replace(['\r', '\n'], " ");
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(&l.arquivo) {
        let _ = writeln!(f, "{} [{nivel}] {texto}", agora());
    }
}

pub fn pasta_logs() -> Option<PathBuf> {
    LOG.get().and_then(|l| l.lock().ok().map(|l| l.pasta.clone()))
}

/// As últimas `n` linhas do registro.
pub fn ultimas_linhas(n: usize) -> String {
    let Some(l) = LOG.get() else { return String::new() };
    let Ok(l) = l.lock() else { return String::new() };
    // só o fim do arquivo (o registro cresce enquanto o app fica aberto na bandeja por dias)
    let t = {
        use std::io::{Read, Seek, SeekFrom};
        let mut b = Vec::new();
        if let Ok(mut f) = fs::File::open(&l.arquivo) {
            let tam = f.metadata().map(|m| m.len()).unwrap_or(0);
            let _ = f.seek(SeekFrom::Start(tam.saturating_sub(256 * 1024)));
            let _ = f.read_to_end(&mut b);
        }
        String::from_utf8_lossy(&b).into_owned()
    };
    let linhas: Vec<&str> = t.lines().collect();
    linhas[linhas.len().saturating_sub(n)..].join("\n")
}

// ---------------- uma instância por perfil ----------------

/// Se já existe um RVC! aberto com este perfil, pede para ele aparecer e devolve false (esta sai).
/// Senão, chama `ao_pedir` toda vez que outra instância pedir para aparecer.
pub fn instancia_unica(perfil: &str, avisar_outra: bool, ao_pedir: impl Fn() + Send + 'static) -> bool {
    let nome = HSTRING::from(format!("Local\\RVC-mostrar-{perfil}"));
    unsafe {
        let Ok(ev) = CreateEventW(None, false, false, PCWSTR(nome.as_ptr())) else { return true };
        if GetLastError() == ERROR_ALREADY_EXISTS {
            if avisar_outra {
                let _ = SetEvent(ev);
            }
            return false;
        }
        let ev = ev.0 as usize;
        std::thread::spawn(move || loop {
            WaitForSingleObject(HANDLE(ev as *mut _), INFINITE);
            ao_pedir();
        });
    }
    true
}

// ---------------- abrir com o Windows ----------------

const CHAVE_RUN: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const VALOR_RUN: &str = "RVC";

fn abrir_run(escrita: bool) -> Option<HKEY> {
    let mut k = HKEY::default();
    let acesso = if escrita { KEY_SET_VALUE | KEY_QUERY_VALUE } else { KEY_QUERY_VALUE };
    let chave = HSTRING::from(CHAVE_RUN);
    unsafe { RegOpenKeyExW(HKEY_CURRENT_USER, PCWSTR(chave.as_ptr()), None, acesso, &mut k).ok().ok()? };
    Some(k)
}

pub fn autostart_ligado() -> bool {
    let Some(k) = abrir_run(false) else { return false };
    let nome = HSTRING::from(VALOR_RUN);
    let r = unsafe { RegQueryValueExW(k, PCWSTR(nome.as_ptr()), None, None, None, None) };
    unsafe {
        let _ = RegCloseKey(k);
    }
    r.is_ok()
}

pub fn definir_autostart(ligar: bool) -> Result<(), String> {
    let k = abrir_run(true).ok_or("não consegui abrir o registro do Windows")?;
    let nome = HSTRING::from(VALOR_RUN);
    let r = if ligar {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        // abre direto na bandeja, sem janela
        let cmd: Vec<u16> = format!("\"{}\" --bandeja", exe.display()).encode_utf16().chain([0]).collect();
        let bytes = unsafe { std::slice::from_raw_parts(cmd.as_ptr() as *const u8, cmd.len() * 2) };
        unsafe { RegSetValueExW(k, PCWSTR(nome.as_ptr()), None, REG_SZ, Some(bytes)) }
    } else {
        let r = unsafe { RegDeleteValueW(k, PCWSTR(nome.as_ptr())) };
        if r == windows::Win32::Foundation::ERROR_FILE_NOT_FOUND { windows::Win32::Foundation::ERROR_SUCCESS } else { r }
    };
    unsafe {
        let _ = RegCloseKey(k);
    }
    r.ok().map_err(|e| e.to_string())
}

// ---------------- tempo sem mexer no PC ----------------

pub fn ocioso_ms() -> u32 {
    let mut li = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    unsafe {
        if !GetLastInputInfo(&mut li).as_bool() {
            return 0;
        }
        GetTickCount().wrapping_sub(li.dwTime)
    }
}

// ---------------- abrir links e pastas ----------------

/// Abre no navegador padrão. Só aceita os endereços do projeto.
pub fn abrir_link(url: &str) -> Result<(), String> {
    if !url.starts_with("https://github.com/Fekaziroh/rvc-releases") {
        return Err("endereço não permitido".into());
    }
    abrir_no_navegador(url)
}

/// Abre um endereço da internet no navegador padrão (ShellExecute "open"), sem passar pelo explorer.
pub fn abrir_no_navegador(url: &str) -> Result<(), String> {
    use windows::core::{w, PCWSTR};
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
    let u: Vec<u16> = url.encode_utf16().chain([0]).collect();
    let r = unsafe { ShellExecuteW(None, w!("open"), PCWSTR(u.as_ptr()), None, None, SW_SHOWNORMAL) };
    if r.0 as usize > 32 { Ok(()) } else { Err("não foi possível abrir o link".into()) }
}

pub fn abrir_pasta(p: &Path) -> Result<(), String> {
    std::process::Command::new("explorer").arg(p).spawn().map(|_| ()).map_err(|e| e.to_string())
}
