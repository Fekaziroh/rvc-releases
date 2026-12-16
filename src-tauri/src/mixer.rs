//! Mixer de volume do Windows: o som do app sai pelo WebView2 (processo filho), então o Windows
//! mostra "Microsoft Edge WebView2". Aqui renomeamos essas sessões de áudio para "RVC", com o ícone
//! do app. Roda de tempos em tempos, porque cada saída de som nova cria uma sessão nova.
use std::collections::{HashMap, HashSet};
use std::thread;
use std::time::Duration;

use windows::core::{Interface, HSTRING, GUID};
use windows::Win32::Foundation::CloseHandle;
use windows::Win32::Media::Audio::*;
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};
use windows::Win32::System::Diagnostics::ToolHelp::*;
use windows::Win32::System::Threading::GetCurrentProcessId;

/// Grupo fixo das sessões de som do app (qualquer valor, desde que seja sempre o mesmo).
const GRUPO: GUID = GUID::from_u128(0x5a1a_0b0e_7e5c_4d1a_9c3e_52564321_0001);
/// Processos cuja sessão recusou o nome (registra uma vez só, e não a cada 3 s).
static AVISADO: std::sync::Mutex<Vec<u32>> = std::sync::Mutex::new(Vec::new());

/// Todos os processos descendentes deste app (o WebView2 e os filhos dele, como o serviço de áudio).
fn nossa_arvore() -> HashSet<u32> {
    let mut pais: HashMap<u32, Vec<u32>> = HashMap::new();
    unsafe {
        if let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) {
            let mut e = PROCESSENTRY32W { dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
            if Process32FirstW(snap, &mut e).is_ok() {
                loop {
                    pais.entry(e.th32ParentProcessID).or_default().push(e.th32ProcessID);
                    if Process32NextW(snap, &mut e).is_err() {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snap);
        }
    }
    let raiz = unsafe { GetCurrentProcessId() };
    let mut arvore = HashSet::from([raiz]);
    let mut fila = vec![raiz];
    while let Some(p) = fila.pop() {
        for &f in pais.get(&p).map(|v| v.as_slice()).unwrap_or(&[]) {
            if f != p && arvore.insert(f) {
                fila.push(f);
            }
        }
    }
    arvore
}

/// Renomeia as sessões de áudio do app em todas as saídas de som ativas. Devolve quantas mudou.
pub fn renomear(nome: &str, icone: &str) -> u32 {
    let arvore = nossa_arvore();
    let mut mudou = 0;
    unsafe {
        let Ok(enumerador) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else { return 0 };
        let Ok(saidas) = enumerador.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE) else { return 0 };
        let n = saidas.GetCount().unwrap_or(0);
        for i in 0..n {
            let Ok(saida) = saidas.Item(i) else { continue };
            let Ok(gerente) = saida.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else { continue };
            let Ok(sessoes) = gerente.GetSessionEnumerator() else { continue };
            for j in 0..sessoes.GetCount().unwrap_or(0) {
                let Ok(s) = sessoes.GetSession(j) else { continue };
                let Ok(s2) = s.cast::<IAudioSessionControl2>() else { continue };
                let Ok(pid) = s2.GetProcessId() else { continue };
                if !arvore.contains(&pid) {
                    continue;
                }
                // todas as sessões do app no mesmo grupo: o mixer junta sessões com o mesmo "grouping param"
                // numa linha só (a do WebView2 entra junto com a do RVC!, mesmo quando ela não aceita o nome)
                if s.GetGroupingParam().ok() != Some(GRUPO) {
                    let _ = s.SetGroupingParam(&GRUPO, &GUID::zeroed());
                }
                let atual = s.GetDisplayName().ok().and_then(|p| p.to_string().ok()).unwrap_or_default();
                if atual != nome {
                    let r = s.SetDisplayName(&HSTRING::from(nome), &GUID::zeroed());
                    let _ = s.SetIconPath(&HSTRING::from(icone), &GUID::zeroed());
                    let depois = s.GetDisplayName().ok().and_then(|p| p.to_string().ok()).unwrap_or_default();
                    if r.is_ok() && depois == nome {
                        mudou += 1;
                    } else if AVISADO.lock().map(|mut a| if a.contains(&pid) { false } else { a.push(pid); true }).unwrap_or(false) {
                        crate::log("aviso", &format!("mixer: a sessão de som do processo {pid} não aceitou o nome ({:?})", r.err().map(|e| e.code())));
                    }
                }
            }
        }
    }
    mudou
}

/// Fica de olho a cada 3 s (sessões novas aparecem quando alguém entra numa sala, troca a saída etc.).
pub fn vigiar() {
    thread::spawn(|| {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
        let icone = std::env::current_exe().map(|p| format!("{},0", p.display())).unwrap_or_default();
        loop {
            renomear("RVC!", &icone);
            thread::sleep(Duration::from_secs(3));
        }
    });
}

/// Para testes: nome de cada sessão de áudio do app (pid, nome).
pub fn listar() -> Vec<(u32, String)> {
    let arvore = nossa_arvore();
    let mut v = Vec::new();
    unsafe {
        let Ok(enumerador) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) else { return v };
        let Ok(saidas) = enumerador.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE) else { return v };
        for i in 0..saidas.GetCount().unwrap_or(0) {
            let Ok(saida) = saidas.Item(i) else { continue };
            let Ok(gerente) = saida.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) else { continue };
            let Ok(sessoes) = gerente.GetSessionEnumerator() else { continue };
            for j in 0..sessoes.GetCount().unwrap_or(0) {
                let Ok(s) = sessoes.GetSession(j) else { continue };
                let Ok(s2) = s.cast::<IAudioSessionControl2>() else { continue };
                let Ok(pid) = s2.GetProcessId() else { continue };
                if arvore.contains(&pid) {
                    v.push((pid, s.GetDisplayName().ok().and_then(|p| p.to_string().ok()).unwrap_or_default()));
                }
            }
        }
    }
    v
}
