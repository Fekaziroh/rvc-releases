//! Prévia de links na conversa: título, site, descrição e imagem da página.
//! YouTube usa o oEmbed oficial; o resto, as etiquetas "og:" da página. Guarda em memória para não repetir.

use base64::Engine;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::Read;
use std::net::{IpAddr, SocketAddr, ToSocketAddrs};
use std::sync::{Mutex, OnceLock};
use std::time::Duration;

static CACHE: OnceLock<Mutex<HashMap<String, Value>>> = OnceLock::new();
const AGENTE: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) RVC/1 (previa de links)";

/// Endereço da internet de verdade? (fora: rede local, Radmin 26.x, o próprio PC, CGNAT, multicast...)
pub fn publico(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => {
            let o = v.octets();
            !(v.is_private() || v.is_loopback() || v.is_link_local() || v.is_unspecified() || v.is_multicast() || v.is_broadcast() || v.is_documentation()
                || o[0] == 0 || o[0] == 26 || (o[0] == 100 && (64..128).contains(&o[1])) || o[0] >= 240)
        }
        IpAddr::V6(v) => {
            let s = v.segments();
            // formas de IPv6 que levam a um IPv4 de dentro: NAT64 (64:ff9b::), 6to4 (2002::) com IPv4 local,
            // IPv4-compatível (::a.b.c.d) e o antigo site-local (fec0::)
            if (s[0] == 0x64 && s[1] == 0xff9b) || (s[0] & 0xffc0) == 0xfec0 || s[..6].iter().all(|&x| x == 0) {
                return false;
            }
            if s[0] == 0x2002 {
                let v4 = std::net::Ipv4Addr::new((s[1] >> 8) as u8, s[1] as u8, (s[2] >> 8) as u8, s[2] as u8);
                if !publico(&IpAddr::V4(v4)) {
                    return false;
                }
            }
            !(v.is_loopback() || v.is_unspecified() || v.is_multicast() || (s[0] & 0xfe00) == 0xfc00 || (s[0] & 0xffc0) == 0xfe80)
                && v.to_ipv4_mapped().map_or(true, |m| publico(&IpAddr::V4(m)))
        }
    }
}

fn agente() -> ureq::Agent {
    // o resolvedor só devolve endereços públicos: um link para o roteador, para o próprio PC ou para alguém
    // da rede Radmin não é buscado (nem se um site redirecionar para lá)
    ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(6))
        .redirects(5)
        .user_agent(AGENTE)
        .resolver(|end: &str| -> std::io::Result<Vec<SocketAddr>> {
            let v: Vec<SocketAddr> = end.to_socket_addrs()?.filter(|a| publico(&a.ip())).collect();
            if v.is_empty() { Err(std::io::Error::new(std::io::ErrorKind::PermissionDenied, "endereço local")) } else { Ok(v) }
        })
        .build()
}

fn ler(resp: ureq::Response, max: u64) -> Option<Vec<u8>> {
    let mut v = Vec::new();
    resp.into_reader().take(max).read_to_end(&mut v).ok()?;
    Some(v)
}

/// Valor de um atributo dentro de uma etiqueta HTML (aspas simples ou duplas).
fn atributo(tag: &str, nome: &str) -> Option<String> {
    let baixo = tag.to_ascii_lowercase();
    let mut i = 0;
    while let Some(p) = baixo[i..].find(nome) {
        let ini = i + p + nome.len();
        let resto = baixo[ini..].trim_start();
        if let Some(r) = resto.strip_prefix('=') {
            let r = r.trim_start();
            let off = tag.len() - r.len();
            let aspas = r.chars().next()?;
            if aspas == '"' || aspas == '\'' {
                let fim = tag[off + 1..].find(aspas)?;
                return Some(tag[off + 1..off + 1 + fim].to_string());
            }
        }
        i = ini;
    }
    None
}

fn desescapar(s: &str) -> String {
    s.replace("&amp;", "&").replace("&quot;", "\"").replace("&#39;", "'").replace("&#x27;", "'").replace("&lt;", "<").replace("&gt;", ">").replace("&nbsp;", " ")
}

fn metas(html: &str) -> HashMap<String, String> {
    let mut m = HashMap::new();
    let baixo = html.to_ascii_lowercase();
    let mut i = 0;
    while let Some(p) = baixo[i..].find("<meta") {
        let ini = i + p;
        let Some(f) = baixo[ini..].find('>') else { break };
        let tag = &html[ini..ini + f];
        if let (Some(chave), Some(valor)) = (atributo(tag, "property").or_else(|| atributo(tag, "name")), atributo(tag, "content")) {
            m.entry(chave.to_ascii_lowercase()).or_insert_with(|| desescapar(valor.trim()));
        }
        i = ini + f;
    }
    if let (Some(a), Some(b)) = (baixo.find("<title"), baixo.find("</title>")) {
        if let Some(fa) = baixo[a..].find('>') {
            if a + fa + 1 <= b {
                m.entry("title".into()).or_insert_with(|| desescapar(html[a + fa + 1..b].trim()));
            }
        }
    }
    m
}

fn imagem(url: &str) -> Option<String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return None;
    }
    let r = agente().get(url).call().ok()?;
    let tipo = r.content_type().to_string();
    if !tipo.starts_with("image/") {
        return None;
    }
    let dados = ler(r, 1024 * 1024)?; // em base64 no cache: 2 MB por imagem somava centenas de MB
    Some(format!("data:{tipo};base64,{}", base64::engine::general_purpose::STANDARD.encode(dados)))
}

fn host(url: &str) -> String {
    url.split("//").nth(1).unwrap_or("").split(['/', '?', '#']).next().unwrap_or("").trim_start_matches("www.").to_string()
}

fn buscar(url: &str) -> Option<Value> {
    let h = host(url);
    if h == "youtube.com" || h == "m.youtube.com" || h == "youtu.be" || h == "music.youtube.com" {
        let o: Value = agente().get("https://www.youtube.com/oembed").query("url", url).query("format", "json").call().ok()?.into_json().ok()?;
        let thumb = o["thumbnail_url"].as_str().and_then(imagem);
        return Some(json!({ "site": "YouTube", "autor": o["author_name"], "titulo": o["title"], "imagem": thumb, "video": true, "cor": "#ff0033" }));
    }
    let r = agente().get(url).call().ok()?;
    if !r.content_type().contains("html") {
        return None;
    }
    let bytes = ler(r, 512 * 1024)?;
    let html = String::from_utf8_lossy(&bytes);
    let m = metas(&html);
    let titulo = m.get("og:title").or_else(|| m.get("twitter:title")).or_else(|| m.get("title")).cloned()?;
    let desc = m.get("og:description").or_else(|| m.get("twitter:description")).or_else(|| m.get("description")).cloned();
    let img = m.get("og:image").or_else(|| m.get("twitter:image")).map(|u| {
        if u.starts_with("//") { format!("https:{u}") } else if u.starts_with('/') { format!("https://{h}{u}") } else { u.clone() }
    });
    let video = m.get("og:type").map(|t| t.starts_with("video")).unwrap_or(false);
    Some(json!({
        "site": m.get("og:site_name").cloned().unwrap_or(h.clone()),
        "titulo": titulo.chars().take(200).collect::<String>(),
        "descricao": desc.map(|d| d.chars().take(300).collect::<String>()),
        "imagem": img.as_deref().and_then(imagem),
        "video": video,
        "cor": m.get("theme-color"),
    }))
}

/// Devolve a prévia (ou null se a página não tiver o que mostrar).
pub fn previa(url: &str) -> Value {
    let cache = CACHE.get_or_init(Default::default);
    if let Some(v) = cache.lock().unwrap().get(url) {
        return v.clone();
    }
    let v = buscar(url).unwrap_or(Value::Null);
    let mut c = cache.lock().unwrap();
    // pelo tamanho também: 300 prévias com imagem grande passavam de meio giga na memória
    let bytes: usize = c.values().map(|x| x.to_string().len()).sum();
    if c.len() > 300 || bytes > 48 * 1024 * 1024 {
        c.clear();
    }
    c.insert(url.to_string(), v.clone());
    v
}
