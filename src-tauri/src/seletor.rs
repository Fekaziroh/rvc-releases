//! Lista as telas e janelas que podem ser transmitidas, com miniatura (nosso seletor,
//! no lugar do seletor do navegador).
use base64::Engine;
use serde::Serialize;
use windows::core::BOOL;
use windows::Win32::Foundation::{HWND, LPARAM, RECT};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::Storage::Xps::{PrintWindow, PRINT_WINDOW_FLAGS};
use windows::Win32::System::Threading::GetCurrentProcessId;
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Serialize)]
pub struct Fonte {
    pub id: String,
    pub tipo: &'static str,
    pub nome: String,
    pub largura: i32,
    pub altura: i32,
    pub miniatura: Option<String>,
    /// ícone do programa da janela (para a live só de áudio)
    pub icone: Option<String>,
}

const MINI_L: i32 = 320;
const MINI_A: i32 = 180;

fn encaixar(w: i32, h: i32) -> (i32, i32) {
    let e = f64::min(MINI_L as f64 / w as f64, MINI_A as f64 / h as f64);
    (((w as f64 * e) as i32).max(2), ((h as f64 * e) as i32).max(2))
}

fn jpeg(bgra: &[u8], w: i32, h: i32) -> Option<String> {
    let mut rgb = Vec::with_capacity((w * h * 3) as usize);
    for px in bgra.chunks_exact(4) {
        rgb.extend_from_slice(&[px[2], px[1], px[0]]);
    }
    let mut saida = Vec::new();
    let mut enc = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut saida, 70);
    enc.encode(&rgb, w as u32, h as u32, image::ExtendedColorType::Rgb8).ok()?;
    Some(format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(&saida)))
}

/// Reduz a área (sx,sy,sw,sh) de `origem` para uma miniatura JPEG.
unsafe fn reduzir(origem: HDC, sx: i32, sy: i32, sw: i32, sh: i32) -> Option<String> {
    let (tw, th) = encaixar(sw, sh);
    let mem = CreateCompatibleDC(Some(origem));
    let bmp = CreateCompatibleBitmap(origem, tw, th);
    let antigo = SelectObject(mem, bmp.into());
    SetStretchBltMode(mem, HALFTONE);
    let _ = StretchBlt(mem, 0, 0, tw, th, Some(origem), sx, sy, sw, sh, SRCCOPY);
    let mut bi = BITMAPINFO::default();
    bi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    bi.bmiHeader.biWidth = tw;
    bi.bmiHeader.biHeight = -th;
    bi.bmiHeader.biPlanes = 1;
    bi.bmiHeader.biBitCount = 32;
    bi.bmiHeader.biCompression = BI_RGB.0;
    let mut buf = vec![0u8; (tw * th * 4) as usize];
    let linhas = GetDIBits(mem, bmp, 0, th as u32, Some(buf.as_mut_ptr() as *mut _), &mut bi, DIB_RGB_COLORS);
    SelectObject(mem, antigo);
    let _ = DeleteObject(bmp.into());
    let _ = DeleteDC(mem);
    if linhas == 0 { None } else { jpeg(&buf, tw, th) }
}

unsafe fn miniatura_tela(r: RECT) -> Option<String> {
    let tela = GetDC(None);
    let m = reduzir(tela, r.left, r.top, r.right - r.left, r.bottom - r.top);
    ReleaseDC(None, tela);
    m
}

unsafe fn miniatura_janela(h: HWND, w: i32, a: i32) -> Option<String> {
    let tela = GetDC(None);
    let mem = CreateCompatibleDC(Some(tela));
    let bmp = CreateCompatibleBitmap(tela, w, a);
    let antigo = SelectObject(mem, bmp.into());
    // 2 = PW_RENDERFULLCONTENT: pega também janelas desenhadas pela placa (navegadores, apps modernos)
    let ok = PrintWindow(h, mem, PRINT_WINDOW_FLAGS(2)).as_bool();
    let m = if ok { reduzir(mem, 0, 0, w, a) } else { None };
    SelectObject(mem, antigo);
    let _ = DeleteObject(bmp.into());
    let _ = DeleteDC(mem);
    ReleaseDC(None, tela);
    m
}

unsafe extern "system" fn junta_monitor(h: HMONITOR, _: HDC, _: *mut RECT, lp: LPARAM) -> BOOL {
    (*(lp.0 as *mut Vec<HMONITOR>)).push(h);
    true.into()
}

unsafe extern "system" fn junta_janela(h: HWND, lp: LPARAM) -> BOOL {
    (*(lp.0 as *mut Vec<HWND>)).push(h);
    true.into()
}

pub fn listar(com_miniaturas: bool) -> Vec<Fonte> {
    let mut v = Vec::new();
    unsafe {
        // ---- telas (monitores)
        let mut mons: Vec<HMONITOR> = Vec::new();
        let _ = EnumDisplayMonitors(None, None, Some(junta_monitor), LPARAM(&mut mons as *mut _ as isize));
        for (i, m) in mons.iter().enumerate() {
            let mut info = MONITORINFOEXW::default();
            info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
            if !GetMonitorInfoW(*m, &mut info.monitorInfo).as_bool() {
                continue;
            }
            let r = info.monitorInfo.rcMonitor;
            let principal = info.monitorInfo.dwFlags & MONITORINFOF_PRIMARY != 0;
            v.push(Fonte {
                id: format!("m:{}", m.0 as isize),
                tipo: "tela",
                nome: format!("Tela {}{}", i + 1, if principal { " (principal)" } else { "" }),
                largura: r.right - r.left,
                altura: r.bottom - r.top,
                miniatura: if com_miniaturas { miniatura_tela(r) } else { None },
                icone: None,
                });
        }

        // ---- janelas
        let mut jans: Vec<HWND> = Vec::new();
        let _ = EnumWindows(Some(junta_janela), LPARAM(&mut jans as *mut _ as isize));
        let eu = GetCurrentProcessId();
        for h in jans {
            if !IsWindowVisible(h).as_bool() || IsIconic(h).as_bool() {
                continue;
            }
            let estilo = GetWindowLongW(h, GWL_EXSTYLE) as u32;
            if estilo & WS_EX_TOOLWINDOW.0 != 0 {
                continue;
            }
            let mut escondida = 0u32;
            let _ = DwmGetWindowAttribute(h, DWMWA_CLOAKED, &mut escondida as *mut _ as *mut _, 4);
            if escondida != 0 {
                continue;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(h, Some(&mut pid));
            if pid == eu {
                continue;
            }
            let mut classe = [0u16; 64];
            let n = GetClassNameW(h, &mut classe);
            let classe = String::from_utf16_lossy(&classe[..n.max(0) as usize]);
            if classe == "Progman" || classe == "WorkerW" || classe == "Shell_TrayWnd" {
                continue;
            }
            let mut titulo = [0u16; 256];
            let n = GetWindowTextW(h, &mut titulo);
            if n <= 0 {
                continue;
            }
            let titulo = String::from_utf16_lossy(&titulo[..n as usize]);
            let mut r = RECT::default();
            let _ = GetWindowRect(h, &mut r);
            let (w, a) = (r.right - r.left, r.bottom - r.top);
            if w < 120 || a < 80 {
                continue;
            }
            v.push(Fonte {
                id: format!("j:{}", h.0 as isize),
                tipo: "janela",
                nome: titulo,
                largura: w,
                altura: a,
                miniatura: if com_miniaturas { miniatura_janela(h, w, a) } else { None },
                icone: if com_miniaturas { crate::atividade::caminho(pid).and_then(|c| crate::atividade::icone_exe(&c)) } else { None },
            });
        }
    }
    v
}

/// Miniatura de uma fonte só (a prévia da live que os outros veem sem abrir).
pub fn miniatura(id: &str) -> Option<String> {
    unsafe {
        if let Some(m) = id.strip_prefix("m:") {
            let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
            if !GetMonitorInfoW(HMONITOR(m.parse::<isize>().ok()? as *mut _), &mut info).as_bool() {
                return None;
            }
            return miniatura_tela(info.rcMonitor);
        }
        let h = HWND(id.strip_prefix("j:")?.parse::<isize>().ok()? as *mut _);
        if !IsWindow(Some(h)).as_bool() || IsIconic(h).as_bool() {
            return None;
        }
        let mut r = RECT::default();
        GetWindowRect(h, &mut r).ok()?;
        miniatura_janela(h, r.right - r.left, r.bottom - r.top)
    }
}
