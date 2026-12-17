//! Passar o controle: quem assiste joga no PC de quem transmite (teclado e mouse, via SendInput).
//! Só vale dentro do que está sendo transmitido: janela -> só com ela em primeiro plano e o mouse dentro dela;
//! tela -> o mouse fica nela e o teclado só vai para janela que está nela. A tecla Windows nunca passa.

use serde::Deserialize;
use std::collections::HashSet;
use std::sync::Mutex;
use windows::Win32::Foundation::{CloseHandle, HWND, POINT, RECT};
use windows::Win32::System::Threading::{GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
use windows::Win32::Graphics::Gdi::{ClientToScreen, GetMonitorInfoW, MonitorFromWindow, HMONITOR, MONITORINFO, MONITOR_DEFAULTTONULL};
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Deserialize)]
pub struct Ev {
    t: String,
    #[serde(default)]
    c: String,
    #[serde(default)]
    x: f64,
    #[serde(default)]
    y: f64,
    #[serde(default)]
    b: u8,
    #[serde(default)]
    d: i32,
}

/// Teclas e botões apertados por quem está no controle (para soltar tudo ao tirar o controle).
static PRESAS: Mutex<Option<HashSet<(u16, bool)>>> = Mutex::new(None);
static BOTOES: Mutex<u8> = Mutex::new(0);

/// KeyboardEvent.code -> (scancode, estendida). Layout físico: vale para qualquer idioma de teclado.
pub fn scancode(c: &str) -> Option<(u16, bool)> {
    let fila = |s: &str, base: u16, ch: &str| s.find(ch).map(|i| (base + i as u16, false));
    if let Some(l) = c.strip_prefix("Key") {
        return fila("QWERTYUIOP", 0x10, l).or_else(|| fila("ASDFGHJKL", 0x1E, l)).or_else(|| fila("ZXCVBNM", 0x2C, l));
    }
    if let Some(d) = c.strip_prefix("Digit") {
        return fila("1234567890", 0x02, d);
    }
    if let Some(n) = c.strip_prefix('F').and_then(|n| n.parse::<u16>().ok()) {
        return match n { 1..=10 => Some((0x3A + n, false)), 11 => Some((0x57, false)), 12 => Some((0x58, false)), _ => None };
    }
    if let Some(n) = c.strip_prefix("Numpad").and_then(|n| n.parse::<u16>().ok()) {
        return [0x52, 0x4F, 0x50, 0x51, 0x4B, 0x4C, 0x4D, 0x47, 0x48, 0x49].get(n as usize).map(|&s| (s, false));
    }
    Some(match c {
        "Escape" => (0x01, false), "Minus" => (0x0C, false), "Equal" => (0x0D, false), "Backspace" => (0x0E, false),
        "Tab" => (0x0F, false), "BracketLeft" => (0x1A, false), "BracketRight" => (0x1B, false), "Enter" => (0x1C, false),
        "ControlLeft" => (0x1D, false), "Semicolon" => (0x27, false), "Quote" => (0x28, false), "Backquote" => (0x29, false),
        "ShiftLeft" => (0x2A, false), "Backslash" => (0x2B, false), "Comma" => (0x33, false), "Period" => (0x34, false),
        "Slash" => (0x35, false), "ShiftRight" => (0x36, false), "NumpadMultiply" => (0x37, false), "AltLeft" => (0x38, false),
        "Space" => (0x39, false), "CapsLock" => (0x3A, false), "NumLock" => (0x45, false), "ScrollLock" => (0x46, false),
        "NumpadSubtract" => (0x4A, false), "NumpadAdd" => (0x4E, false), "NumpadDecimal" => (0x53, false),
        "IntlBackslash" => (0x56, false), "IntlRo" => (0x73, false), "NumpadComma" => (0x7E, false),
        "NumpadEnter" => (0x1C, true), "ControlRight" => (0x1D, true), "NumpadDivide" => (0x35, true), "AltRight" => (0x38, true),
        "Home" => (0x47, true), "ArrowUp" => (0x48, true), "PageUp" => (0x49, true), "ArrowLeft" => (0x4B, true),
        "ArrowRight" => (0x4D, true), "End" => (0x4F, true), "ArrowDown" => (0x50, true), "PageDown" => (0x51, true),
        "Insert" => (0x52, true), "Delete" => (0x53, true), "ContextMenu" => (0x5D, true),
        _ => return None, // MetaLeft/MetaRight (Windows) e o resto: não passam
    })
}

fn tecla(sc: u16, ext: bool, solta: bool) -> INPUT {
    let mut f = KEYEVENTF_SCANCODE;
    if ext { f |= KEYEVENTF_EXTENDEDKEY; }
    if solta { f |= KEYEVENTF_KEYUP; }
    INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wScan: sc, dwFlags: f, ..Default::default() } } }
}
fn mouse(dx: i32, dy: i32, dados: i32, f: MOUSE_EVENT_FLAGS) -> INPUT {
    INPUT { r#type: INPUT_MOUSE, Anonymous: INPUT_0 { mi: MOUSEINPUT { dx, dy, mouseData: dados as u32, dwFlags: f, ..Default::default() } } }
}
const BOTAO: [(MOUSE_EVENT_FLAGS, MOUSE_EVENT_FLAGS); 3] = [
    (MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP), (MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP), (MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP),
];

/// Programas do Windows que nunca recebem o controle (barra de tarefas, área de trabalho, Iniciar, pesquisa, Explorador, Gerenciador de Tarefas).
const PROIBIDOS: [&str; 8] = ["explorer.exe", "startmenuexperiencehost.exe", "searchhost.exe", "shellexperiencehost.exe", "taskmgr.exe", "lockapp.exe", "applicationframehost.exe", "consent.exe"];
fn proibido(exe: &str) -> bool { PROIBIDOS.contains(&exe.to_ascii_lowercase().as_str()) }

/// Janela que pode receber o controle: não é do Windows (lista acima), nem do próprio RVC.
unsafe fn permitida(h: HWND) -> bool {
    if h.is_invalid() { return false; }
    let raiz = GetAncestor(h, GA_ROOTOWNER);
    let h = if raiz.is_invalid() { h } else { raiz };
    let mut pid = 0u32;
    GetWindowThreadProcessId(h, Some(&mut pid));
    if pid == 0 || pid == GetCurrentProcessId() { return false; }
    let Ok(p) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else { return false }; // sem acesso (ex.: admin): não passa
    let mut buf = [0u16; 520];
    let mut n = buf.len() as u32;
    let ok = QueryFullProcessImageNameW(p, PROCESS_NAME_WIN32, windows::core::PWSTR(buf.as_mut_ptr()), &mut n).is_ok();
    let _ = CloseHandle(p);
    if !ok { return false; }
    let caminho = String::from_utf16_lossy(&buf[..n as usize]);
    !proibido(caminho.rsplit('\\').next().unwrap_or(""))
}

/// Retângulo na tela do que está sendo transmitido e se a janela da frente está dentro dele (e pode receber o controle).
unsafe fn area(fonte: &str) -> Option<(RECT, bool)> {
    let frente = GetForegroundWindow();
    if !permitida(frente) { return Some((RECT::default(), false)); }
    if let Some(m) = fonte.strip_prefix("m:") {
        let h = HMONITOR(m.parse::<isize>().ok()? as *mut _);
        let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        if !GetMonitorInfoW(h, &mut info).as_bool() { return None; }
        return Some((info.rcMonitor, MonitorFromWindow(frente, MONITOR_DEFAULTTONULL) == h));
    }
    let h = HWND(fonte.strip_prefix("j:")?.parse::<isize>().ok()? as *mut _);
    if !IsWindow(Some(h)).as_bool() || IsIconic(h).as_bool() { return None; }
    let mut r = RECT::default();
    GetClientRect(h, &mut r).ok()?;
    let mut p = POINT::default();
    let _ = ClientToScreen(h, &mut p);
    Some((RECT { left: p.x, top: p.y, right: p.x + r.right, bottom: p.y + r.bottom }, frente == h))
}

/// Devolve se o que é transmitido está na frente (sem isso, teclado e mouse não passam: a interface avisa quem transmite).
pub fn injetar(fonte: &str, evs: &[Ev]) -> bool {
    let Some((mut r, mut na_frente)) = (unsafe { area(fonte) }) else { return false };
    let mut cur = POINT::default();
    let _ = unsafe { GetCursorPos(&mut cur) };
    // clique e roda só caem dentro da área e numa janela permitida (na tela inteira, a barra de tarefas fica de fora)
    let dentro = |r: &RECT, p: &POINT| p.x >= r.left && p.x < r.right && p.y >= r.top && p.y < r.bottom && unsafe { permitida(WindowFromPoint(*p)) };
    // antes de apertar, clicar ou rolar: manda o que já está na fila e confere de novo quem está na frente e onde está o cursor
    // (antes, um lote inteiro usava a conferência do começo: dava para abrir o Iniciar e digitar nele no mesmo lote)
    let conferir = |lista: &mut Vec<INPUT>, r: &mut RECT, na_frente: &mut bool, cur: &mut POINT| {
        if !lista.is_empty() { unsafe { SendInput(lista, std::mem::size_of::<INPUT>() as i32) }; lista.clear(); }
        match unsafe { area(fonte) } { Some((a, f)) => { *r = a; *na_frente = f; } None => *na_frente = false }
        let _ = unsafe { GetCursorPos(cur) };
    };
    let mut lista = Vec::new();
    let mut presas = PRESAS.lock().unwrap();
    let presas = presas.get_or_insert_with(HashSet::new);
    let mut botoes = BOTOES.lock().unwrap();
    for e in evs {
        match e.t.as_str() {
            "kd" | "ku" => {
                let Some((sc, ext)) = scancode(&e.c) else { continue };
                let solta = e.t == "ku";
                if !solta {
                    conferir(&mut lista, &mut r, &mut na_frente, &mut cur);
                    // atalhos que abrem outra coisa do Windows: Ctrl+Esc (Iniciar), Alt+Tab, Alt+Esc, Alt+F4, Ctrl+Shift+Esc
                    let ctrl = presas.contains(&(0x1D, false)) || presas.contains(&(0x1D, true));
                    let alt = presas.contains(&(0x38, false)) || presas.contains(&(0x38, true));
                    if (sc == 0x01 && (ctrl || alt)) || (alt && (sc == 0x0F || sc == 0x3E)) { continue }
                }
                // soltar sempre passa (tecla nunca fica presa); apertar só com o que é transmitido na frente
                if solta { if !presas.remove(&(sc, ext)) { continue } } else if !na_frente { continue } else { presas.insert((sc, ext)); }
                lista.push(tecla(sc, ext, solta));
            }
            "mm" if na_frente && e.x.is_finite() && e.y.is_finite() => {
                let x = r.left + ((r.right - r.left - 1) as f64 * e.x.clamp(0.0, 1.0)) as i32;
                let y = r.top + ((r.bottom - r.top - 1) as f64 * e.y.clamp(0.0, 1.0)) as i32;
                let (vx, vy) = unsafe { (GetSystemMetrics(SM_XVIRTUALSCREEN), GetSystemMetrics(SM_YVIRTUALSCREEN)) };
                let (vw, vh) = unsafe { (GetSystemMetrics(SM_CXVIRTUALSCREEN).max(2), GetSystemMetrics(SM_CYVIRTUALSCREEN).max(2)) };
                lista.push(mouse((x - vx) * 65535 / (vw - 1), (y - vy) * 65535 / (vh - 1), 0, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK));
                cur = POINT { x, y };
            }
            // movimento relativo (jogo com o mouse preso): só com o cursor dentro
            "mr" => {
                conferir(&mut lista, &mut r, &mut na_frente, &mut cur);
                if na_frente && dentro(&r, &cur) { lista.push(mouse((e.x as i32).clamp(-500, 500), (e.y as i32).clamp(-500, 500), 0, MOUSEEVENTF_MOVE)); }
            }
            "bd" | "bu" if (e.b as usize) < 3 => {
                let bit = 1u8 << e.b;
                if e.t == "bu" { if *botoes & bit == 0 { continue } *botoes &= !bit; lista.push(mouse(0, 0, 0, BOTAO[e.b as usize].1)); }
                else {
                    conferir(&mut lista, &mut r, &mut na_frente, &mut cur);
                    if na_frente && dentro(&r, &cur) { *botoes |= bit; lista.push(mouse(0, 0, 0, BOTAO[e.b as usize].0)); }
                }
            }
            "w" => {
                conferir(&mut lista, &mut r, &mut na_frente, &mut cur);
                if na_frente && dentro(&r, &cur) { lista.push(mouse(0, 0, e.d.clamp(-1200, 1200), MOUSEEVENTF_WHEEL)); }
            }
            _ => {}
        }
    }
    if !lista.is_empty() { unsafe { SendInput(&lista, std::mem::size_of::<INPUT>() as i32) }; }
    na_frente
}

/// Tirou o controle (ou a live acabou): solta tudo o que ficou apertado.
pub fn soltar() {
    let mut lista: Vec<INPUT> = PRESAS.lock().unwrap().take().unwrap_or_default().into_iter().map(|(s, e)| tecla(s, e, true)).collect();
    let mut b = BOTOES.lock().unwrap();
    for (i, (_, up)) in BOTAO.iter().enumerate() { if *b & (1 << i) != 0 { lista.push(mouse(0, 0, 0, *up)); } }
    *b = 0;
    if !lista.is_empty() { unsafe { SendInput(&lista, std::mem::size_of::<INPUT>() as i32) }; }
}

#[cfg(test)]
mod teste {
    use super::scancode;
    #[test]
    fn proibidos() {
        assert!(super::proibido("Explorer.EXE"));
        assert!(super::proibido("taskmgr.exe"));
        assert!(!super::proibido("game.exe"));
    }
    #[test]
    fn teclas() {
        assert_eq!(scancode("KeyW"), Some((0x11, false)));
        assert_eq!(scancode("KeyM"), Some((0x32, false)));
        assert_eq!(scancode("Digit0"), Some((0x0B, false)));
        assert_eq!(scancode("F10"), Some((0x44, false)));
        assert_eq!(scancode("F12"), Some((0x58, false)));
        assert_eq!(scancode("Numpad7"), Some((0x47, false)));
        assert_eq!(scancode("ArrowUp"), Some((0x48, true)));
        assert_eq!(scancode("MetaLeft"), None);
        assert_eq!(scancode("KeyÇ"), None);
    }
}

// ------------------------------------------------------------ controle de videogame (ViGEmBus)
// Cada pessoa com o controle ligado ganha um controle de Xbox virtual; a ordem da lista é a ordem dos controles.

struct Pad(vigem_client::Xbox360Wired<vigem_client::Client>);
// shortcut: o handle do driver só é usado com o Mutex travado; se der problema, mover os controles para uma thread própria
unsafe impl Send for Pad {}
static PADS: Mutex<Vec<Pad>> = Mutex::new(Vec::new());

pub fn vigem() -> bool { vigem_client::Client::connect().is_ok() }

/// Deixa `n` controles virtuais ligados (no máximo 7) e todos soltos (a ordem pode ter mudado).
/// Ligar um controle espera o driver: isso é feito fora da trava (os comandos dos controles já ligados não esperam).
pub fn pads(n: usize) -> Result<usize, String> {
    let n = n.min(7);
    let falta = {
        let mut v = PADS.lock().unwrap();
        while v.len() > n {
            if let Some(mut p) = v.pop() { let _ = p.0.unplug(); }
        }
        n - v.len()
    };
    let mut novos = Vec::new();
    for _ in 0..falta {
        let c = vigem_client::Client::connect().map_err(|e| format!("ViGEmBus: {e:?}"))?;
        let mut p = vigem_client::Xbox360Wired::new(c, vigem_client::TargetId::XBOX360_WIRED);
        p.plugin().map_err(|e| format!("ViGEmBus: {e:?}"))?;
        let _ = p.wait_ready();
        novos.push(Pad(p));
    }
    let mut v = PADS.lock().unwrap();
    for p in novos {
        if v.len() < n { v.push(p) } else { let mut p = p; let _ = p.0.unplug(); } // outro pedido mudou o número nesse meio tempo
    }
    for p in v.iter_mut() { let _ = p.0.update(&vigem_client::XGamepad::default()); }
    Ok(v.len())
}

#[derive(Deserialize)]
pub struct Gp { b: u16, lt: u8, rt: u8, lx: i16, ly: i16, rx: i16, ry: i16 }

pub fn pad(i: usize, g: &Gp) {
    if let Some(p) = PADS.lock().unwrap().get_mut(i) {
        let _ = p.0.update(&vigem_client::XGamepad {
            buttons: vigem_client::XButtons(g.b & !vigem_client::XButtons::GUIDE), // o botão Xbox abre a Game Bar: não passa
            left_trigger: g.lt, right_trigger: g.rt, thumb_lx: g.lx, thumb_ly: g.ly, thumb_rx: g.rx, thumb_ry: g.ry,
        });
    }
}
