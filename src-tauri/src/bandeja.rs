//! Ícone na bandeja do Windows (perto do relógio): fechar a janela deixa o RVC! rodando,
//! para os amigos continuarem te vendo online e você receber chamadas.
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Wry};

pub struct Bandeja {
    mic: CheckMenuItem<Wry>,
    audio: CheckMenuItem<Wry>,
    chamada: MenuItem<Wry>,
    status: Vec<(String, CheckMenuItem<Wry>)>,
}

pub const STATUS: [(&str, &str); 4] = [("disp", "Disponível"), ("aus", "Ausente"), ("ocup", "Ocupado"), ("inv", "Invisível")];

/// Traz a janela de volta (da bandeja ou minimizada).
pub fn mostrar(app: &AppHandle) {
    if let Some(j) = app.get_webview_window("main") {
        let _ = j.show();
        let _ = j.unminimize();
        let _ = j.set_focus();
        let _ = app.emit("janela", "visivel");
    }
}

pub fn criar(app: &AppHandle) -> tauri::Result<Bandeja> {
    let abrir = MenuItem::with_id(app, "abrir", "Abrir o RVC!", true, None::<&str>)?;
    let mic = CheckMenuItem::with_id(app, "mic", "Silenciar microfone", true, false, None::<&str>)?;
    let audio = CheckMenuItem::with_id(app, "audio", "Silenciar áudio", true, false, None::<&str>)?;
    let chamada = MenuItem::with_id(app, "sair-chamada", "Sair da chamada", false, None::<&str>)?;
    let mut status = Vec::new();
    for (id, nome) in STATUS {
        status.push((id.to_string(), CheckMenuItem::with_id(app, format!("st-{id}"), nome, true, id == "disp", None::<&str>)?));
    }
    let itens: Vec<&dyn tauri::menu::IsMenuItem<Wry>> = status.iter().map(|(_, c)| c as &dyn tauri::menu::IsMenuItem<Wry>).collect();
    let sub = Submenu::with_items(app, "Status", true, &itens)?;
    let sair = MenuItem::with_id(app, "sair", "Sair", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&abrir, &sep1, &mic, &audio, &chamada, &sub, &sep2, &sair])?;

    let mut b = TrayIconBuilder::with_id("rvc").tooltip("RVC!").menu(&menu).show_menu_on_left_click(false);
    if let Some(ic) = app.default_window_icon() {
        b = b.icon(ic.clone());
    }
    b.on_menu_event(|app, ev| match ev.id().as_ref() {
        "abrir" => mostrar(app),
        "sair" => {
            crate::sistema::registrar("info", "saiu pela bandeja");
            // a interface grava o perfil (tempo de jogo, visto) antes de fechar
            let _ = app.emit("bandeja", "sair".to_string());
            let app = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(700));
                app.exit(0);
            });
        }
        outro => {
            let _ = app.emit("bandeja", outro.to_string());
        }
    })
    .on_tray_icon_event(|tray, ev| {
        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
            mostrar(tray.app_handle());
        }
    })
    .build(app)?;
    Ok(Bandeja { mic, audio, chamada, status })
}

impl Bandeja {
    /// O menu mostra o estado real (a interface manda sempre que muda).
    pub fn atualizar(&self, mudo: bool, surdo: bool, status: &str, em_chamada: bool) {
        let _ = self.chamada.set_enabled(em_chamada);
        let _ = self.mic.set_checked(mudo);
        let _ = self.audio.set_checked(surdo);
        for (id, c) in &self.status {
            let _ = c.set_checked(id == status);
        }
    }
}
