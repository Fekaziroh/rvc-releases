//! "Jogando" e "Ouvindo": olha as janelas abertas, sem ler nada de dentro dos programas.
//! Jogo = janela de um executável numa pasta de jogos (Steam, Epic, Riot, Xbox) ou de uma lista curta.
//! Música = o que toca nos controles de mídia do Windows (Spotify, Apple Music, Deezer...), fora navegadores.

use serde::Serialize;
use windows::core::{BOOL, PWSTR};
use windows::Win32::Foundation::{CloseHandle, FILETIME, HWND, LPARAM, RECT};
use windows::Win32::System::Threading::{GetProcessTimes, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
use windows::Win32::UI::WindowsAndMessaging::*;

#[derive(Serialize, Default)]
pub struct Atividade {
    pub jogo: Option<String>,
    /// ícone do jogo (só quando o jogo muda)
    pub jogo_ic: Option<String>,
    /// capa vertical da biblioteca da Steam
    pub jogo_capa: Option<String>,
    /// quando o processo do jogo abriu (ms desde 1970): o tempo de jogo continua certo se o RVC! reiniciar
    pub jogo_ini: Option<f64>,
    pub musica: Option<Musica>,
}

#[derive(Serialize, Clone)]
pub struct Musica {
    pub titulo: String,
    pub artista: String,
    pub app: String,
    /// segundos já tocados e duração (0 = sem duração)
    pub pos: f64,
    pub dur: f64,
    /// capa em JPEG pequeno (data URL), só lida quando a música muda
    pub capa: Option<String>,
}

unsafe extern "system" fn junta(h: HWND, lp: LPARAM) -> BOOL {
    (*(lp.0 as *mut Vec<HWND>)).push(h);
    true.into()
}

pub(crate) fn caminho(pid: u32) -> Option<String> {
    unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = [0u16; 520];
        let mut n = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(h, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut n).is_ok();
        let _ = CloseHandle(h);
        ok.then(|| String::from_utf16_lossy(&buf[..n as usize]))
    }
}

/// Hora em que o processo abriu, em ms desde 1970.
fn aberto_em(pid: u32) -> Option<f64> {
    unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let (mut cri, mut sai, mut k, mut u) = (FILETIME::default(), FILETIME::default(), FILETIME::default(), FILETIME::default());
        let ok = GetProcessTimes(h, &mut cri, &mut sai, &mut k, &mut u).is_ok();
        let _ = CloseHandle(h);
        if !ok { return None; }
        let t = ((cri.dwHighDateTime as u64) << 32) | cri.dwLowDateTime as u64;
        let ms = (t / 10_000) as f64 - 11_644_473_600_000.0;
        (ms > 0.0).then_some(ms)
    }
}

/// Pastas que não são jogo mesmo estando na pasta da Steam/Epic.
const FORA: &[&str] = &["wallpaper_engine", "steamworks shared", "steamvr", "steam controller configs", "launcher", "directxredist", "epic online services"];
/// Executáveis conhecidos fora das pastas de lojas.
const CONHECIDOS: &[(&str, &str)] = &[
    ("robloxplayerbeta.exe", "Roblox"),
    ("osu!.exe", "osu!"),
    ("gta5.exe", "Grand Theft Auto V"),
    ("minecraft.windows.exe", "Minecraft"),
    ("leagueclientux.exe", "League of Legends"),
    ("league of legends.exe", "League of Legends"),
];

/// Nome do jogo pelo caminho do executável (None se não parece jogo).
pub fn jogo_do_caminho(c: &str) -> Option<String> {
    let baixo = c.to_lowercase();
    for marca in ["\\steamapps\\common\\", "\\epic games\\", "\\riot games\\", "\\xboxgames\\"] {
        if let Some(i) = baixo.find(marca) {
            let resto = &c[i + marca.len()..];
            let nome = resto.split('\\').next()?.trim();
            if nome.is_empty() || !resto.contains('\\') || FORA.contains(&nome.to_lowercase().as_str()) {
                return None;
            }
            // Riot: "Riot Client" é o lançador
            if nome.eq_ignore_ascii_case("riot client") {
                return None;
            }
            return Some(nome.chars().take(48).collect());
        }
    }
    let exe = baixo.rsplit('\\').next()?;
    CONHECIDOS.iter().find(|(e, _)| *e == exe).map(|(_, n)| n.to_string())
}

pub fn ler() -> Atividade {
    let mut a = Atividade::default();
    let mut jans: Vec<HWND> = Vec::new();
    unsafe {
        let _ = EnumWindows(Some(junta), LPARAM(&mut jans as *mut _ as isize));
        let mut caminhos: std::collections::HashMap<u32, Option<String>> = std::collections::HashMap::new();
        for h in jans {
            if !IsWindowVisible(h).as_bool() {
                continue;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(h, Some(&mut pid));
            let Some(c) = caminhos.entry(pid).or_insert_with(|| caminho(pid)).clone() else { continue };
            if a.jogo.is_none() {
                let mut r = RECT::default();
                let _ = GetWindowRect(h, &mut r);
                if r.right - r.left >= 300 && r.bottom - r.top >= 200 {
                    if let Some(nome) = jogo_do_caminho(&c) {
                        let mut ult = ICONE.lock().unwrap_or_else(|e| e.into_inner());
                        if ult.as_ref().map(|x| &x.0) != Some(&c) {
                            *ult = Some((c.clone(), info_jogo(&c, nome)));
                        }
                        let j = &ult.as_ref().unwrap().1;
                        (a.jogo, a.jogo_ic, a.jogo_capa) = (Some(j.nome.clone()), j.ic.clone(), j.capa.clone());
                        a.jogo_ini = aberto_em(pid);
                    }
                }
            }
        }
    }
    a.musica = musica();
    a
}

/// Nome curto do app a partir do id que o Windows dá (None = navegador, que não conta como música).
pub fn nome_app(aumid: &str) -> Option<String> {
    let b = aumid.to_lowercase();
    // shortcut: navegador fica de fora (o título seria de qualquer vídeo); YouTube Music no navegador não aparece
    if ["chrome", "msedge", "firefox", "308046b0af4a39cb", "opera", "brave", "vivaldi"].iter().any(|n| b.contains(n)) {
        return None;
    }
    for (chave, nome) in [("spotify", "Spotify"), ("applemusic", "Apple Music"), ("itunes", "iTunes"), ("deezer", "Deezer"), ("tidal", "TIDAL"),
        ("amazonmusic", "Amazon Music"), ("zunemusic", "Media Player"), ("foobar", "foobar2000"), ("aimp", "AIMP"), ("musicbee", "MusicBee"), ("vlc", "VLC")] {
        if b.contains(chave) {
            return Some(nome.into());
        }
    }
    let n = aumid.split('!').next_back().unwrap_or(aumid).trim_end_matches(".exe").trim_end_matches(".EXE");
    let n = n.rsplit(['\\', '.']).next().unwrap_or(n);
    (!n.is_empty()).then(|| n.chars().take(24).collect())
}

static ICONE: std::sync::Mutex<Option<(String, JogoInfo)>> = std::sync::Mutex::new(None);
static CAPA: std::sync::Mutex<Option<(String, Option<String>)>> = std::sync::Mutex::new(None);

fn capa(props: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties) -> Option<String> {
    use windows::Storage::Streams::DataReader;
    let fluxo = props.Thumbnail().ok()?.OpenReadAsync().ok()?.join().ok()?;
    let tam = fluxo.Size().ok()?.min(4_000_000) as u32;
    let leitor = DataReader::CreateDataReader(&fluxo).ok()?;
    leitor.LoadAsync(tam).ok()?.join().ok()?;
    let mut buf = vec![0u8; tam as usize];
    leitor.ReadBytes(&mut buf).ok()?;
    let img = image::load_from_memory(&buf).ok()?.thumbnail(128, 128).to_rgb8();
    let mut saida = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut saida, 78)
        .encode(&img, img.width(), img.height(), image::ExtendedColorType::Rgb8).ok()?;
    use base64::Engine;
    Some(format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(&saida)))
}

fn musica() -> Option<Musica> {
    use windows::Media::Control::*;
    let s = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().ok()?.join().ok()?.GetCurrentSession().ok()?;
    if s.GetPlaybackInfo().ok()?.PlaybackStatus().ok()? != GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing {
        return None;
    }
    let app = nome_app(&s.SourceAppUserModelId().ok()?.to_string())?;
    let props = s.TryGetMediaPropertiesAsync().ok()?.join().ok()?;
    let titulo: String = props.Title().ok()?.to_string().trim().chars().take(80).collect();
    if titulo.is_empty() {
        return None;
    }
    let artista: String = props.Artist().map(|a| a.to_string()).unwrap_or_default().trim().chars().take(60).collect();
    // tempo: o Windows dá a posição na última atualização; soma o que passou desde então
    let (mut pos, mut dur) = (0.0, 0.0);
    if let Ok(t) = s.GetTimelineProperties() {
        let seg = |d: windows::Foundation::TimeSpan| d.Duration as f64 / 1e7;
        dur = t.EndTime().map(seg).unwrap_or(0.0);
        pos = t.Position().map(seg).unwrap_or(0.0);
        if let Ok(ult) = t.LastUpdatedTime() {
            let agora = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs_f64()).unwrap_or(0.0) + 11_644_473_600.0;
            let passou = agora - ult.UniversalTime as f64 / 1e7;
            if (0.0..86400.0).contains(&passou) {
                pos += passou;
            }
        }
        if dur > 0.0 {
            pos = pos.clamp(0.0, dur);
        }
    }
    let chave = format!("{titulo}\u{1}{artista}");
    let mut c = CAPA.lock().ok()?;
    if c.as_ref().map(|x| &x.0) != Some(&chave) {
        *c = Some((chave, capa(&props)));
    }
    Some(Musica { titulo, artista, app, pos, dur, capa: c.as_ref().and_then(|x| x.1.clone()) })
}

#[cfg(test)]
mod testes {
    use super::{jogo_do_caminho as j, nome_app};
    #[test]
    fn icone() {
        for (exe, saida) in [(r"C:\Windows\System32\mspaint.exe", "ic1"), (r"C:\Windows\explorer.exe", "ic2"), (r"C:\Windows\System32\calc.exe", "ic3")] {
            if let Some(i) = super::icone_exe(exe) {
                assert!(i.starts_with("data:image/png;base64,"));
                if let Ok(p) = std::env::var("ICONE_SAIDA") { let _ = std::fs::write(format!("{p}/{saida}.txt"), i); }
            }
        }
        assert!(super::icone_exe(r"C:\Windows\explorer.exe").is_some());
    }
    #[test]
    fn steam_real() {
        if let Some((n, c)) = super::steam(r"D:\SteamLibrary\steamapps\common\ELDEN RING\Game\eldenring.exe") {
            assert_eq!(n, "ELDEN RING");
            if let (Some(c), Ok(p)) = (c, std::env::var("ICONE_SAIDA")) { let _ = std::fs::write(format!("{p}/capa-steam.txt"), c); }
        }
        if let Some((n, _)) = super::steam(r"C:\Program Files (x86)\Steam\steamapps\common\Hollow Knight Silksong\x.exe") { assert_eq!(n, "Hollow Knight: Silksong"); }
        for (k, c) in [("hades", r"D:\SteamLibrary\steamapps\common\Hades\x.exe"), ("silk", r"C:\Program Files (x86)\Steam\steamapps\common\Hollow Knight Silksong\x.exe"), ("terraria", r"C:\Program Files (x86)\Steam\steamapps\common\Terraria\x.exe")] {
            if let (Some((_, Some(cp))), Ok(p)) = (super::steam(c), std::env::var("ICONE_SAIDA")) { let _ = std::fs::write(format!("{p}/capa-{k}.txt"), cp); }
        }
    }
    #[test]
    fn caminhos() {
        assert_eq!(j(r"D:\SteamLibrary\steamapps\common\ELDEN RING\Game\eldenring.exe").as_deref(), Some("ELDEN RING"));
        assert_eq!(j(r"C:\Program Files\Epic Games\Fortnite\FortniteGame\Binaries\Win64\FortniteClient-Win64-Shipping.exe").as_deref(), Some("Fortnite"));
        assert_eq!(j(r"C:\Riot Games\VALORANT\live\VALORANT.exe").as_deref(), Some("VALORANT"));
        assert_eq!(j(r"C:\Riot Games\Riot Client\RiotClientServices.exe"), None);
        assert_eq!(j(r"C:\Steam\steamapps\common\wallpaper_engine\wallpaper64.exe"), None);
        assert_eq!(j(r"C:\Users\x\AppData\Local\Roblox\Versions\v1\RobloxPlayerBeta.exe").as_deref(), Some("Roblox"));
        assert_eq!(j(r"C:\Windows\explorer.exe"), None);
        assert_eq!(nome_app("Spotify.exe").as_deref(), Some("Spotify"));
        assert_eq!(nome_app("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify").as_deref(), Some("Spotify"));
        assert_eq!(nome_app("Chrome"), None);
        assert_eq!(nome_app("308046B0AF4A39CB"), None);
        assert_eq!(nome_app("Microsoft.ZuneMusic_8wekyb3d8bbwe!Microsoft.ZuneMusic").as_deref(), Some("Media Player"));
    }
}

/// Ícone do executável do jogo (64 px, PNG com transparência).
pub fn icone_exe(caminho: &str) -> Option<String> {
    use windows::Win32::Graphics::Gdi::*;
    const T: i32 = 64;
    let mut nome = [0u16; 260];
    for (i, c) in caminho.encode_utf16().take(259).enumerate() {
        nome[i] = c;
    }
    unsafe {
        let mut ic = [HICON::default()];
        if PrivateExtractIconsW(&nome, 0, T, T, Some(&mut ic), None, 0) == 0 || ic[0].is_invalid() {
            return None;
        }
        let tela = GetDC(None);
        let mem = CreateCompatibleDC(Some(tela));
        let mut bi = BITMAPINFO::default();
        bi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        bi.bmiHeader.biWidth = T;
        bi.bmiHeader.biHeight = -T;
        bi.bmiHeader.biPlanes = 1;
        bi.bmiHeader.biBitCount = 32;
        bi.bmiHeader.biCompression = BI_RGB.0;
        let mut bits: *mut core::ffi::c_void = std::ptr::null_mut();
        let dib = CreateDIBSection(Some(mem), &bi, DIB_RGB_COLORS, &mut bits, None, 0).ok();
        let mut px = Vec::new();
        if let Some(dib) = dib {
            let antigo = SelectObject(mem, dib.into());
            if DrawIconEx(mem, 0, 0, ic[0], T, T, 0, None, DI_NORMAL).is_ok() && !bits.is_null() {
                px = std::slice::from_raw_parts(bits as *const u8, (T * T * 4) as usize).to_vec();
            }
            SelectObject(mem, antigo);
            let _ = DeleteObject(dib.into());
        }
        let _ = DeleteDC(mem);
        ReleaseDC(None, tela);
        let _ = DestroyIcon(ic[0]);
        if px.is_empty() {
            return None;
        }
        // ícone antigo sem transparência: tudo opaco
        let sem_alfa = px.chunks_exact(4).all(|p| p[3] == 0);
        let mut rgba = Vec::with_capacity(px.len());
        for p in px.chunks_exact(4) {
            rgba.extend_from_slice(&[p[2], p[1], p[0], if sem_alfa { 255 } else { p[3] }]);
        }
        let mut saida = Vec::new();
        use image::ImageEncoder;
        image::codecs::png::PngEncoder::new(&mut saida).write_image(&rgba, T as u32, T as u32, image::ExtendedColorType::Rgba8).ok()?;
        use base64::Engine;
        Some(format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(&saida)))
    }
}

#[derive(Clone)]
struct JogoInfo {
    nome: String,
    ic: Option<String>,
    capa: Option<String>,
}

/// Pasta da Steam (onde fica a arte da biblioteca).
fn steam_raiz() -> Option<std::path::PathBuf> {
    use windows::core::w;
    use windows::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_SZ};
    let mut buf = [0u16; 520];
    let mut tam = (buf.len() * 2) as u32;
    unsafe { RegGetValueW(HKEY_CURRENT_USER, w!("Software\\Valve\\Steam"), w!("SteamPath"), RRF_RT_REG_SZ, None, Some(buf.as_mut_ptr() as *mut _), Some(&mut tam)).ok().ok()?; }
    let n = buf.iter().position(|&c| c == 0).unwrap_or(0);
    Some(String::from_utf16_lossy(&buf[..n]).into())
}

/// Valor de uma chave num .acf da Steam ("chave"		"valor").
fn acf(texto: &str, chave: &str) -> Option<String> {
    texto.lines().find_map(|l| {
        let mut p = l.split('"').filter(|s| !s.trim().is_empty());
        (p.next()? .eq_ignore_ascii_case(chave)).then(|| p.next().map(str::to_string)).flatten()
    })
}

/// Jogo da Steam: nome da loja e capa da biblioteca (120×180), lidos do que a Steam já guarda no PC.
fn steam(c: &str) -> Option<(String, Option<String>)> {
    let baixo = c.to_lowercase();
    let i = baixo.find("\\steamapps\\common\\")?;
    let pasta = c[i + 18..].split('\\').next()?;
    let apps = std::path::Path::new(&c[..i]).join("steamapps");
    for e in std::fs::read_dir(&apps).ok()?.flatten() {
        let n = e.file_name().to_string_lossy().to_lowercase();
        if !n.starts_with("appmanifest_") || !n.ends_with(".acf") {
            continue;
        }
        let Ok(t) = std::fs::read_to_string(e.path()) else { continue };
        if !acf(&t, "installdir").is_some_and(|d| d.eq_ignore_ascii_case(pasta)) {
            continue;
        }
        let nome: String = acf(&t, "name")?.chars().take(48).collect();
        let id = acf(&t, "appid")?;
        let capa = steam_raiz().and_then(|r| {
            capa_jpeg(&capa_steam(&r.join("appcache").join("librarycache"), &id)?)
        });
        return Some((nome, capa));
    }
    None
}

/// Capa pequena (120×180) em data URL.
fn capa_jpeg(arq: &std::path::Path) -> Option<String> {
    capa_de(image::open(arq).ok()?)
}
fn capa_de(img: image::DynamicImage) -> Option<String> {
    let img = img.thumbnail(120, 180).to_rgb8();
    let mut saida = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut saida, 80).encode(&img, img.width(), img.height(), image::ExtendedColorType::Rgb8).ok()?;
    use base64::Engine;
    Some(format!("data:image/jpeg;base64,{}", base64::engine::general_purpose::STANDARD.encode(&saida)))
}

/// Capas dos jogos da coleção que ainda não têm (jogados antes de a capa existir ou de a Steam mudar de pasta):
/// procura pelo nome em todas as bibliotecas da Steam do PC. Só lê arquivos locais.
pub fn capas_por_nome(nomes: &[String]) -> Vec<(String, String)> {
    let Some(raiz) = steam_raiz() else {
        return nomes.iter().take(8).filter_map(|n| capa_online(None, n).map(|c| (n.clone(), c))).collect();
    };
    let base = raiz.join("appcache").join("librarycache");
    // bibliotecas: a principal e as do libraryfolders.vdf ("path"		"D:\\SteamLibrary")
    let mut libs = vec![raiz.clone()];
    if let Ok(t) = std::fs::read_to_string(raiz.join("steamapps").join("libraryfolders.vdf")) {
        for l in t.lines() {
            let mut p = l.split('"').filter(|x| !x.trim().is_empty());
            if p.next().is_some_and(|k| k.eq_ignore_ascii_case("path")) {
                if let Some(v) = p.next() { libs.push(v.replace("\\\\", "\\").into()); }
            }
        }
    }
    let quero: std::collections::HashSet<String> = nomes.iter().map(|n| n.to_lowercase()).collect();
    let mut r = Vec::new();
    let mut ids: Vec<(String, String)> = Vec::new();
    for lib in libs.iter().take(16) {
        let Ok(l) = std::fs::read_dir(lib.join("steamapps")) else { continue };
        for e in l.flatten().take(2000) {
            let n = e.file_name().to_string_lossy().to_lowercase();
            if !n.starts_with("appmanifest_") || !n.ends_with(".acf") { continue; }
            let Ok(t) = std::fs::read_to_string(e.path()) else { continue };
            let (Some(nome), Some(id)) = (acf(&t, "name"), acf(&t, "appid")) else { continue };
            let nome: String = nome.chars().take(48).collect();
            if !quero.contains(&nome.to_lowercase()) || r.iter().any(|(x, _): &(String, String)| x == &nome) { continue; }
            if let Some(c) = capa_steam(&base, &id).and_then(|a| capa_jpeg(&a)) { r.push((nome, c)); } else { ids.push((nome, id)); }
        }
    }
    // o que a Steam do PC não tem guardado: a capa da loja (com o id do .acf, ou procurando pelo nome)
    for n in nomes.iter().take(8) {
        if r.iter().any(|(x, _)| x.eq_ignore_ascii_case(n)) { continue; }
        let id = ids.iter().find(|(x, _)| x.eq_ignore_ascii_case(n)).map(|(_, i)| i.clone());
        if let Some(c) = capa_online(id, n) { r.push((n.clone(), c)); }
    }
    r
}

/// Capa da loja da Steam (só a imagem pública do jogo; nada do usuário vai junto). Sem o id, procura pelo nome e
/// só aceita o jogo de nome igual (sem contar maiúsculas e símbolos), para não pegar a capa de outro.
fn capa_online(id: Option<String>, nome: &str) -> Option<String> {
    let ag = ureq::AgentBuilder::new().timeout(std::time::Duration::from_secs(8)).user_agent("RVC/1 (capa)").build();
    let id = match id {
        Some(i) if i.chars().all(|c| c.is_ascii_digit()) && !i.is_empty() && i.len() <= 10 => i,
        Some(_) => return None,
        None => {
            let simples = |t: &str| t.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect::<String>();
            let alvo = simples(nome);
            if alvo.len() < 3 { return None; }
            let v: serde_json::Value = ag.get("https://store.steampowered.com/api/storesearch/").query("term", nome).query("l", "english").query("cc", "US")
                .call().ok()?.into_json().ok()?;
            let achado = v["items"].as_array()?.iter().take(10).find(|it| it["name"].as_str().is_some_and(|x| simples(x) == alvo))?;
            achado["id"].as_u64()?.to_string()
        }
    };
    // jogos novos guardam a arte numa pasta com hash: a loja diz o caminho (IStoreBrowseService, sem chave)
    let pelo_hash = || -> Option<String> {
        let pedido = format!(r#"{{"ids":[{{"appid":{id}}}],"context":{{"language":"english","country_code":"US"}},"data_request":{{"include_assets":true}}}}"#);
        let v: serde_json::Value = ag.get("https://api.steampowered.com/IStoreBrowseService/GetItems/v1/").query("input_json", &pedido).call().ok()?.into_json().ok()?;
        let a = &v["response"]["store_items"][0]["assets"];
        let fmt = a["asset_url_format"].as_str()?;
        let arq = a["library_capsule"].as_str().or_else(|| a["library_capsule_2x"].as_str())?;
        // só caminhos simples (nada de outro site no meio)
        if fmt.contains("..") || fmt.contains("://") || arq.contains("..") || arq.contains('/') && arq.matches('/').count() > 1 { return None; }
        Some(format!("https://shared.akamai.steamstatic.com/store_item_assets/{}", fmt.replace("{filename}", arq)))
    };
    let urls = [
        Some(format!("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/{id}/library_600x900.jpg")),
        Some(format!("https://cdn.akamai.steamstatic.com/steam/apps/{id}/library_600x900.jpg")),
    ];
    for url in urls.into_iter().flatten().map(Some).chain(std::iter::once_with(pelo_hash)).flatten() {
        let Ok(resp) = ag.get(&url).call() else { continue };
        if !resp.content_type().starts_with("image/") { continue; }
        let mut v = Vec::new();
        use std::io::Read;
        if resp.into_reader().take(3 * 1024 * 1024 + 1).read_to_end(&mut v).is_err() || v.len() > 3 * 1024 * 1024 { continue; }
        if let Some(c) = image::load_from_memory(&v).ok().and_then(capa_de) { return Some(c); }
    }
    None
}

/// Capa vertical da biblioteca da Steam. A Steam já guardou de três jeitos: `<id>_library_600x900.jpg`,
/// `<id>/library_600x900.jpg` e, nos jogos mais novos, `<id>/<hash>/library_capsule.jpg` (às vezes só a de 2x).
fn capa_steam(base: &std::path::Path, id: &str) -> Option<std::path::PathBuf> {
    let antiga = base.join(format!("{id}_library_600x900.jpg"));
    if antiga.exists() {
        return Some(antiga);
    }
    // olha a pasta do jogo e as subpastas (um nível), e fica com o melhor nome achado
    let mut achados: Vec<std::path::PathBuf> = Vec::new();
    let pasta = base.join(id);
    for e in std::fs::read_dir(&pasta).ok()?.flatten().take(64) {
        let p = e.path();
        if p.is_dir() {
            if let Ok(l) = std::fs::read_dir(&p) {
                achados.extend(l.flatten().take(64).map(|x| x.path()));
            }
        } else {
            achados.push(p);
        }
    }
    let nota = |p: &std::path::Path| {
        let n = p.file_name().map(|x| x.to_string_lossy().to_lowercase()).unwrap_or_default();
        if !(n.ends_with(".jpg") || n.ends_with(".png")) { return 0; }
        match n.trim_end_matches(".jpg").trim_end_matches(".png") {
            "library_600x900" => 4,
            "library_capsule" => 3,
            "library_600x900_2x" => 2,
            "library_capsule_2x" => 1,
            _ => 0,
        }
    };
    achados.into_iter().filter(|p| nota(p) > 0).max_by_key(|p| nota(p))
}

fn info_jogo(c: &str, nome: String) -> JogoInfo {
    let (nome, capa) = steam(c).map(|(n, cp)| (n, cp)).unwrap_or((nome, None));
    JogoInfo { nome, ic: icone_exe(c), capa }
}
