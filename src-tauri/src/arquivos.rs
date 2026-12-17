//! Conversas: histórico em disco e anexos (arquivos, imagens, vídeos, áudios) passados direto entre os PCs.
//! Sem servidor: quem manda guarda o arquivo e serve pela mesma porta TCP da sinalização ("ARQ nome").

use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, SocketAddrV4, TcpStream};
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::Duration;

static PASTA: OnceLock<PathBuf> = OnceLock::new();
pub const MAX_ANEXO: u64 = 200 * 1024 * 1024;
/// Teto da pasta de anexos (o que chega dos outros): ninguém consegue encher o disco mandando arquivo atrás de arquivo.
const MAX_PASTA_ANEXOS: u64 = 5 * 1024 * 1024 * 1024;

fn tamanho_pasta(p: &Path) -> u64 {
    std::fs::read_dir(p).map(|l| l.flatten().filter_map(|e| e.metadata().ok()).map(|m| m.len()).sum()).unwrap_or(0)
}
const MAX_CONVERSA: usize = 8 * 1024 * 1024;

// ---------------- fila do disco ----------------
// Conversas e perfil são lidos e gravados numa linha só, fora da janela: antes cada gravação (DPAPI + disco) rodava
// na linha da interface e o app engasgava com conversa grande ou antivírus olhando. Na fila a ordem fica garantida:
// uma leitura sempre vê a gravação que veio antes dela.

type Tarefa = Box<dyn FnOnce() + Send>;
static FILA: OnceLock<std::sync::Mutex<std::sync::mpsc::Sender<Tarefa>>> = OnceLock::new();

/// Põe no fim da fila e volta na hora.
pub fn na_fila(t: impl FnOnce() + Send + 'static) {
    let tx = FILA.get_or_init(|| {
        let (tx, rx) = std::sync::mpsc::channel::<Tarefa>();
        std::thread::Builder::new().name("disco".into()).spawn(move || for t in rx { t() }).expect("linha do disco");
        std::sync::Mutex::new(tx)
    });
    let _ = tx.lock().unwrap_or_else(|e| e.into_inner()).send(Box::new(t));
}

/// Põe no fim da fila e espera o resultado (sem segurar quem chamou: async).
pub async fn pela_fila<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    na_fila(move || { let _ = tx.send(f()); });
    tauri::async_runtime::spawn_blocking(move || rx.recv().map_err(|_| "fila do disco parou".to_string())).await.map_err(|e| e.to_string())?
}

/// Espera tudo o que já estava na fila (para apagar o perfil sem uma gravação atrasada recriar o arquivo).
pub fn esperar_fila() {
    let (tx, rx) = std::sync::mpsc::channel();
    na_fila(move || { let _ = tx.send(()); });
    let _ = rx.recv_timeout(Duration::from_secs(10));
}

pub fn iniciar(pasta: &Path) {
    let _ = std::fs::create_dir_all(pasta.join("anexos"));
    // downloads que ficaram pela metade (app fechado no meio)
    if let Ok(l) = std::fs::read_dir(pasta.join("anexos")) {
        for e in l.flatten() {
            if e.file_name().to_string_lossy().ends_with(".parte") { let _ = std::fs::remove_file(e.path()); }
        }
    }
    let _ = std::fs::create_dir_all(pasta.join("conversas"));
    let _ = PASTA.set(pasta.to_path_buf());
    cifrar_antigas();
}

// ---------------- histórico cifrado no PC (DPAPI) ----------------
// As conversas ficam cifradas com a conta do Windows: outro usuário do PC, ou o arquivo copiado para outro PC, não lê.

const CIFRA: &[u8] = b"RVC-DPAPI1\n";

fn dpapi(dados: &[u8], cifrar: bool) -> Option<Vec<u8>> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::*;
    unsafe {
        let entra = CRYPT_INTEGER_BLOB { cbData: dados.len() as u32, pbData: dados.as_ptr() as *mut u8 };
        let mut sai = CRYPT_INTEGER_BLOB::default();
        let r = if cifrar {
            CryptProtectData(&entra, PCWSTR::null(), None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut sai)
        } else {
            CryptUnprotectData(&entra, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut sai)
        };
        r.ok()?;
        let v = std::slice::from_raw_parts(sai.pbData, sai.cbData as usize).to_vec();
        let _ = LocalFree(Some(HLOCAL(sai.pbData as _)));
        Some(v)
    }
}

/// Lê um arquivo de conversa (cifrado ou, das versões antigas, em texto). Cifrado que não abre (outra conta do Windows):
/// o arquivo é guardado de lado como .ilegivel e volta vazio, para não ser sobrescrito.
fn ler_cifrado(p: &Path) -> String {
    ler_cifrado_r(p).unwrap_or_default()
}
/// Como ler_cifrado, mas um arquivo que existe e não abriu agora (preso pelo antivírus ou pelo OneDrive) vira erro:
/// quem chama não pode achar que a conversa está vazia e gravar por cima.
fn ler_cifrado_r(p: &Path) -> Result<String, String> {
    let b = match std::fs::read(p) {
        Ok(b) => b,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(String::new()),
        Err(e) => return Err(e.to_string()),
    };
    Ok(ler_cifrado_bytes(p, b))
}
fn ler_cifrado_bytes(p: &Path, b: Vec<u8>) -> String {
    let Some(resto) = b.strip_prefix(CIFRA) else { return String::from_utf8(b).unwrap_or_default() };
    match dpapi(resto, false).and_then(|v| String::from_utf8(v).ok()) {
        Some(t) => t,
        None => {
            let _ = std::fs::rename(p, p.with_extension("ilegivel"));
            String::new()
        }
    }
}

fn gravar_cifrado(p: &Path, texto: &str) -> Result<(), String> {
    let mut b = CIFRA.to_vec();
    b.extend(dpapi(texto.as_bytes(), true).ok_or("não foi possível cifrar")?);
    let tmp = p.with_extension("tmp");
    std::fs::write(&tmp, b).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, p).map_err(|e| e.to_string())
}

/// Conversas das versões antigas (texto aberto) passam a ser cifradas ao abrir o app.
fn cifrar_antigas() {
    let Ok(dir) = pasta("conversas") else { return };
    for e in std::fs::read_dir(dir).into_iter().flatten().flatten() {
        let p = e.path();
        if p.extension().and_then(|x| x.to_str()) != Some("json") { continue; }
        let Ok(b) = std::fs::read(&p) else { continue };
        if b.starts_with(CIFRA) { continue; }
        if let Ok(t) = String::from_utf8(b) { let _ = gravar_cifrado(&p, &t); }
    }
}

fn pasta(sub: &str) -> Result<PathBuf, String> {
    PASTA.get().map(|p| p.join(sub)).ok_or_else(|| "sem pasta".into())
}

/// Nome de anexo: 32 letras hex + extensão curta opcional ("a1b2....png"). Nada de caminhos.
pub fn nome_valido(n: &str) -> bool {
    let (id, ext) = n.split_once('.').unwrap_or((n, ""));
    id.len() == 32
        && id.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        && ext.len() <= 8
        && ext.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
}

pub fn caminho(n: &str) -> Result<PathBuf, String> {
    if !nome_valido(n) {
        return Err("nome inválido".into());
    }
    Ok(pasta("anexos")?.join(n))
}

pub fn id_novo() -> String {
    let mut s = String::new();
    for i in 0..2u64 {
        let mut h = RandomState::new().build_hasher();
        h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0));
        h.write_u64(i);
        s.push_str(&format!("{:016x}", h.finish()));
    }
    s
}

/// Guarda um arquivo que você vai mandar. Devolve o nome com que ele fica (e é pedido pelos outros).
pub fn gravar(ext: &str, dados: &[u8]) -> Result<String, String> {
    if dados.len() as u64 > MAX_ANEXO {
        return Err("arquivo grande demais".into());
    }
    let ext: String = ext.to_ascii_lowercase().chars().filter(|c| c.is_ascii_alphanumeric()).take(8).collect();
    let id = id_novo();
    let nome = if ext.is_empty() { id } else { format!("{id}.{ext}") };
    std::fs::write(caminho(&nome)?, dados).map_err(|e| e.to_string())?;
    Ok(nome)
}

pub fn existe(nome: &str) -> Option<u64> {
    caminho(nome).ok().and_then(|p| std::fs::metadata(p).ok()).map(|m| m.len())
}

/// Alguém pediu "ARQ nome" na conexão: manda "OK tamanho" e o arquivo, ou "NAO".
pub fn servir(nome: &str, c: &mut TcpStream) {
    let arq = caminho(nome).ok().and_then(|p| std::fs::File::open(p).ok());
    let Some(mut f) = arq else {
        let _ = c.write_all(b"NAO\n");
        return;
    };
    let tam = f.metadata().map(|m| m.len()).unwrap_or(0);
    let _ = c.set_write_timeout(Some(Duration::from_secs(30)));
    if c.write_all(format!("OK {tam}\n").as_bytes()).is_ok() {
        let _ = std::io::copy(&mut f, c);
    }
}

/// Baixa um anexo de outro PC. Chama `progresso(recebido, total)` de vez em quando.
/// `maximo`: o tamanho que a lista anunciou (emojis e sons do servidor); o outro PC não pode mandar mais do que isso.
pub fn baixar(ip: Ipv4Addr, porta: u16, nome: &str, maximo: Option<u64>, progresso: impl Fn(u64, u64)) -> Result<u64, String> {
    let destino = caminho(nome)?;
    if let Some(t) = existe(nome) {
        return Ok(t);
    }
    let mut c = TcpStream::connect_timeout(&SocketAddrV4::new(ip, porta).into(), Duration::from_secs(4)).map_err(|e| e.to_string())?;
    let _ = c.set_read_timeout(Some(Duration::from_secs(30)));
    c.write_all(format!("ARQ {nome}\n").as_bytes()).map_err(|e| e.to_string())?;
    let mut r = BufReader::with_capacity(256 * 1024, c);
    let mut linha = String::new();
    Read::by_ref(&mut r).take(64).read_line(&mut linha).map_err(|e| e.to_string())?;
    let tam: u64 = linha.trim().strip_prefix("OK ").and_then(|s| s.parse().ok()).ok_or("o outro PC não tem esse arquivo")?;
    if tam > MAX_ANEXO || maximo.is_some_and(|m| tam > m) {
        return Err("arquivo grande demais".into());
    }
    if let Some(pasta) = destino.parent() {
        if tamanho_pasta(pasta) + tam > MAX_PASTA_ANEXOS {
            return Err("a pasta de anexos chegou a 5 GB".into());
        }
    }
    // nome próprio por download (dois do mesmo arquivo ao mesmo tempo não escrevem no mesmo .parte),
    // e apagado em qualquer erro (antes, um download que parava no meio deixava o .parte ocupando espaço para sempre)
    static SEQ: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
    let parte = PathBuf::from(format!("{}.{}.parte", destino.display(), SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed)));
    struct Apagar<'a>(&'a Path);
    impl Drop for Apagar<'_> {
        fn drop(&mut self) { let _ = std::fs::remove_file(self.0); }
    }
    let _guarda = Apagar(&parte);
    let mut f = std::fs::File::create(&parte).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; 256 * 1024];
    let (mut feito, mut ultimo) = (0u64, 0u64);
    while feito < tam {
        let n = r.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        let n = n.min((tam - feito) as usize);
        f.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        feito += n as u64;
        if feito - ultimo > tam / 50 + 1 {
            ultimo = feito;
            progresso(feito, tam);
        }
    }
    drop(f);
    if feito != tam {
        let _ = std::fs::remove_file(&parte);
        return Err("a transferência parou no meio".into());
    }
    std::fs::rename(&parte, &destino).map_err(|e| e.to_string())?;
    marcar_da_internet(&destino);
    Ok(tam)
}

/// "Marca da internet" (Zone.Identifier), como num download do navegador: ao abrir um programa vindo de outra
/// pessoa, o Windows mostra o aviso do SmartScreen. A cópia para Downloads leva a marca junto.
fn marcar_da_internet(p: &Path) {
    let _ = std::fs::write(format!("{}:Zone.Identifier", p.display()), "[ZoneTransfer]\r\nZoneId=3\r\n");
}

/// O que abre direto pelo app: só tipos de mídia e documento conhecidos. O resto (programas, scripts, atalhos e
/// qualquer extensão que não esteja aqui) só aparece na pasta: uma lista do que é perigoso sempre esquece algum
/// (.py com Python instalado, .rdp, .theme, .xll...).
pub fn abre_direto(nome: &str) -> bool {
    const EXT: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "mp4", "m4v", "webm", "mov", "mkv", "avi", "mp3", "ogg", "opus",
        "wav", "m4a", "flac", "aac", "pdf", "txt", "md", "log", "csv", "json", "docx", "xlsx", "pptx", "odt", "ods", "odp", "zip", "7z", "rar"];
    nome.rsplit_once('.').is_some_and(|(_, e)| EXT.contains(&e.to_ascii_lowercase().as_str()))
}

pub fn tipo(nome: &str) -> &'static str {
    match nome.rsplit_once('.').map(|(_, e)| e).unwrap_or("") {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "mp4" | "m4v" => "video/mp4",
        "webm" => "video/webm",
        "mov" => "video/quicktime",
        "mp3" => "audio/mpeg",
        "ogg" | "oga" | "opus" => "audio/ogg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        _ => "application/octet-stream",
    }
}

/// Responde aos pedidos de http://anexo.localhost/<nome> (imagens, vídeos e áudios dentro da conversa),
/// com suporte a "Range" para dar para pular no vídeo.
pub fn responder(req: &tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
    use tauri::http::{header, Response, StatusCode};
    let nome = req.uri().path().trim_start_matches('/');
    let Ok(p) = caminho(nome) else {
        return Response::builder().status(StatusCode::NOT_FOUND).body(Vec::new()).unwrap();
    };
    let Ok(mut f) = std::fs::File::open(&p) else {
        return Response::builder().status(StatusCode::NOT_FOUND).body(Vec::new()).unwrap();
    };
    let tam = f.metadata().map(|m| m.len()).unwrap_or(0);
    let faixa = req
        .headers()
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("bytes="))
        .and_then(|v| v.split_once('-'))
        .map(|(a, b)| (a.parse::<u64>().unwrap_or(0), b.parse::<u64>().ok()));
    let base = Response::builder().header(header::CONTENT_TYPE, tipo(nome)).header(header::ACCEPT_RANGES, "bytes").header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*");
    match faixa {
        Some((ini, fim)) if ini < tam && fim.map_or(true, |f| f >= ini) => {
            // pedaços de até 4 MB: o player pede o resto conforme precisa (fim antes do início é pedido inválido)
            let fim = fim.unwrap_or(tam - 1).min(tam - 1).min(ini + 4 * 1024 * 1024 - 1);
            use std::io::Seek;
            let _ = f.seek(std::io::SeekFrom::Start(ini));
            let mut buf = vec![0u8; (fim - ini + 1) as usize];
            let _ = f.read_exact(&mut buf);
            base.status(StatusCode::PARTIAL_CONTENT)
                .header(header::CONTENT_RANGE, format!("bytes {ini}-{fim}/{tam}"))
                .body(buf)
                .unwrap()
        }
        _ => {
            let mut buf = Vec::with_capacity(tam as usize);
            let _ = f.read_to_end(&mut buf);
            base.status(StatusCode::OK).body(buf).unwrap()
        }
    }
}

// ---------------- fotos dos amigos (para continuarem aparecendo quando eles saem) ----------------
// Uma foto por pessoa (arquivo com o id da pessoa; a foto nova substitui a antiga). Limite de pessoas escolhido
// nas configurações (padrão 30): passou disso, sai quem foi visto há mais tempo. Cada foto tem até ~150 KB.

fn arquivo_foto(dono: &str) -> Result<PathBuf, String> {
    if dono.is_empty() || dono.len() > 64 || !dono.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') {
        return Err("pessoa inválida".into());
    }
    let p = pasta("fotos")?;
    let _ = std::fs::create_dir_all(&p);
    Ok(p.join(format!("{dono}.txt")))
}

/// Guarda (ou troca) a foto de uma pessoa. O arquivo tem o id da foto na primeira linha e a foto na segunda.
pub fn guardar_foto(dono: &str, id: &str, foto: &str, max: usize) -> Result<(), String> {
    // foto até ~200 KB; banner (dono "<id>-b") até ~360 KB; JPEG, WebP ou GIF
    let max_tam = if dono.ends_with("-b") { 360_000 } else { 200_000 };
    let tipo_ok = ["data:image/jpeg;base64,", "data:image/webp;base64,", "data:image/gif;base64,"].iter().any(|p| foto.starts_with(p));
    if foto.len() > max_tam || !tipo_ok || id.len() > 16 || !id.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("foto inválida".into());
    }
    let p = arquivo_foto(dono)?;
    if std::fs::read_to_string(&p).ok().and_then(|t| t.lines().next().map(|l| l == id)).unwrap_or(false) {
        return Ok(()); // já é essa
    }
    std::fs::write(&p, format!("{id}\n{foto}")).map_err(|e| e.to_string())?;
    podar_fotos(max);
    Ok(())
}

/// Deixa só as `max` fotos mais recentes.
pub fn podar_fotos(max: usize) {
    if max == 0 { return; } // 0 = sem limite
    let max = max.clamp(10, 500);
    let Ok(p) = pasta("fotos") else { return };
    // o limite é de pessoas: foto e banner ("<id>-b") contam como uma só e saem juntos
    if let Ok(lista) = std::fs::read_dir(p) {
        let mut por: std::collections::HashMap<String, (std::time::SystemTime, Vec<PathBuf>)> = std::collections::HashMap::new();
        for e in lista.flatten() {
            let Some(t) = e.metadata().ok().and_then(|m| m.modified().ok()) else { continue };
            let nome = e.file_name().to_string_lossy().to_string();
            let id = nome.strip_suffix(".txt").unwrap_or(&nome);
            let x = por.entry(id.strip_suffix("-b").unwrap_or(id).to_string()).or_insert((t, Vec::new()));
            x.0 = x.0.max(t);
            x.1.push(e.path());
        }
        if por.len() > max {
            let mut v: Vec<_> = por.into_values().collect();
            v.sort_by_key(|x| x.0);
            let sobra = v.len() - max;
            for (_, arqs) in v.into_iter().take(sobra) {
                for a in arqs { let _ = std::fs::remove_file(a); }
            }
        }
    }
}

// ---------------- ícones e capas dos jogos de quem já passou pelo grupo ----------------
// (para o perfil continuar mostrando a coleção quando a pessoa fica offline)

fn arquivo_jogos(dono: &str) -> Result<PathBuf, String> {
    if dono.is_empty() || dono.len() > 64 || !dono.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') {
        return Err("pessoa inválida".into());
    }
    let p = pasta("jogos")?;
    let _ = std::fs::create_dir_all(&p);
    Ok(p.join(format!("{dono}.json")))
}

/// Guarda os ícones e capas (nome, ícone PNG, capa JPEG) dos jogos de uma pessoa. Até 12, do tamanho que o anúncio aceita.
pub fn guardar_jogos(dono: &str, l: &[(String, String, String)]) -> Result<(), String> {
    let ok = |s: &str, pre: &str, max: usize| s.is_empty() || (s.len() < max && s.starts_with(pre));
    let l: Vec<_> = l
        .iter()
        .filter(|(n, ic, cp)| !n.is_empty() && n.chars().count() <= 48 && ok(ic, "data:image/png;base64,", 24_000) && ok(cp, "data:image/jpeg;base64,", 30_000) && !(ic.is_empty() && cp.is_empty()))
        .take(12)
        .collect();
    let p = arquivo_jogos(dono)?;
    if l.is_empty() {
        let _ = std::fs::remove_file(&p);
        return Ok(());
    }
    std::fs::write(&p, serde_json::to_string(&l).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    // só os 80 mais recentes (quem não aparece há muito tempo sai primeiro)
    if let Ok(lista) = std::fs::read_dir(pasta("jogos")?) {
        let mut v: Vec<_> = lista.flatten().filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path()))).collect();
        if v.len() > 80 {
            v.sort();
            for (_, velho) in v.iter().take(v.len() - 80) {
                let _ = std::fs::remove_file(velho);
            }
        }
    }
    Ok(())
}

pub fn ler_jogos(dono: &str) -> Vec<(String, String, String)> {
    arquivo_jogos(dono).ok().and_then(|p| std::fs::read_to_string(p).ok()).and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

/// A foto guardada de uma pessoa: (id da foto, foto).
pub fn ler_foto(dono: &str) -> Option<(String, String)> {
    let t = std::fs::read_to_string(arquivo_foto(dono).ok()?).ok()?;
    let (id, foto) = t.split_once('\n')?;
    Some((id.to_string(), foto.to_string()))
}

// ---------------- histórico das conversas ----------------

fn arquivo_conversa(conv: &str) -> Result<PathBuf, String> {
    if conv.is_empty() || conv.len() > 80 || !conv.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_:".contains(&b)) {
        return Err("conversa inválida".into());
    }
    Ok(pasta("conversas")?.join(format!("{}.json", conv.replace(':', "_"))))
}

pub fn ler_conversa(conv: &str) -> Result<String, String> {
    ler_cifrado_r(&arquivo_conversa(conv)?)
}

pub fn conferir_conversa(conv: &str, conteudo: &str) -> Result<(), String> {
    if conteudo.len() > MAX_CONVERSA {
        return Err("conversa grande demais".into());
    }
    arquivo_conversa(conv).map(|_| ())
}

pub fn gravar_conversa(conv: &str, conteudo: &str) -> Result<(), String> {
    conferir_conversa(conv, conteudo)?;
    gravar_cifrado(&arquivo_conversa(conv)?, conteudo)
}

/// Apaga a conversa (e os arquivos de histórico dela) e os anexos que só ela usava. Devolve os bytes liberados.
pub fn apagar_conversa(conv: &str) -> Result<u64, String> {
    let base = arquivo_conversa(conv)?;
    let prefixo = base.file_stem().and_then(|s| s.to_str()).unwrap_or_default().to_string();
    let dir = pasta("conversas")?;
    let (mut dela, mut outras) = (Vec::new(), String::new());
    for e in std::fs::read_dir(&dir).map_err(|e| e.to_string())?.flatten() {
        let nome = e.file_name().to_string_lossy().to_string();
        let Some(stem) = nome.strip_suffix(".json") else { continue };
        let minha = stem == prefixo || stem.strip_prefix(&prefixo).and_then(|r| r.strip_prefix("-arq")).is_some_and(|n| n.bytes().all(|b| b.is_ascii_digit()));
        // conversa que não abriu agora (antivírus, OneDrive): para tudo, em vez de achar que ela não cita nada
        if minha { dela.push(e.path()) } else { outras.push_str(&ler_cifrado_r(&e.path())?) }
    }
    outras.push_str(&perfil_texto()); // figurinhas e emojis/sons de servidor que eu subi não ficam numa conversa
    let mut livre = 0u64;
    for p in dela {
        let t = ler_cifrado_r(&p)?;
        // anexos citados nessa conversa ("nome":"<32 hex>.ext") que nenhuma outra conversa cita
        for parte in t.split("\"nome\":\"").skip(1) {
            let n = parte.split('"').next().unwrap_or_default();
            if nome_valido(n) && !outras.contains(n) {
                if let Ok(c) = caminho(n) {
                    livre += std::fs::metadata(&c).map(|m| m.len()).unwrap_or(0);
                    let _ = std::fs::remove_file(c);
                }
            }
        }
        livre += std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
        let _ = std::fs::remove_file(p);
    }
    Ok(livre)
}

// ---------------- armazenamento (Configurações > Aplicativo) ----------------

/// O perfil como texto (para achar os nomes de anexo que ele usa: figurinhas, emojis e sons de servidor).
fn perfil_texto() -> String {
    PASTA.get().and_then(|p| std::fs::read_to_string(p.join("perfil.json")).ok()).unwrap_or_default()
}

/// Quanto cada parte ocupa, em bytes.
pub fn uso() -> serde_json::Value {
    let t = |s: &str| pasta(s).map(|p| tamanho_pasta(&p)).unwrap_or(0);
    serde_json::json!({ "conversas": t("conversas"), "anexos": t("anexos"), "fotos": t("fotos") })
}

/// Apaga os anexos recebidos (os que você mandou ficam: os outros baixam de você). As mensagens continuam;
/// o arquivo baixa de novo com um clique, de quem ainda tiver. Devolve os bytes liberados.
pub fn apagar_anexos(eu: &str) -> Result<u64, String> {
    let mut meus = std::collections::HashSet::new();
    for e in std::fs::read_dir(pasta("conversas")?).map_err(|e| e.to_string())?.flatten() {
        if e.path().extension().and_then(|x| x.to_str()) != Some("json") { continue; }
        let t = ler_cifrado_r(&e.path())?; // não abriu agora: para (antes contava como vazia e apagava os seus)
        let Ok(v) = serde_json::from_str::<serde_json::Value>(&t) else { continue };
        for m in v.get("msgs").and_then(|m| m.as_array()).into_iter().flatten() {
            if m.get("de").and_then(|d| d.as_str()) == Some(eu) {
                if let Some(n) = m.get("anexo").and_then(|a| a.get("nome")).and_then(|n| n.as_str()) { meus.insert(n.to_string()); }
            }
        }
    }
    // figurinhas e emojis/sons de servidor que eu subi: os outros baixam de mim
    let perfil = perfil_texto();
    let mut livre = 0;
    for e in std::fs::read_dir(pasta("anexos")?).map_err(|e| e.to_string())?.flatten() {
        let nome = e.file_name().to_string_lossy().to_string();
        if !nome_valido(&nome) || meus.contains(&nome) || perfil.contains(&nome) { continue; }
        livre += e.metadata().map(|m| m.len()).unwrap_or(0);
        let _ = std::fs::remove_file(e.path());
    }
    Ok(livre)
}

fn ms(m: &std::fs::Metadata) -> u64 {
    m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Os anexos guardados, um por um (nome original e tipo tirados das conversas), do mais novo ao mais velho.
pub fn lista_anexos(eu: &str) -> Result<serde_json::Value, String> {
    let mut info = std::collections::HashMap::new();
    for e in std::fs::read_dir(pasta("conversas")?).map_err(|e| e.to_string())?.flatten() {
        let Ok(v) = serde_json::from_str::<serde_json::Value>(&ler_cifrado(&e.path())) else { continue };
        for m in v.get("msgs").and_then(|m| m.as_array()).into_iter().flatten() {
            let Some(a) = m.get("anexo") else { continue };
            let Some(n) = a.get("nome").and_then(|n| n.as_str()) else { continue };
            info.insert(n.to_string(), (a.get("original").cloned(), a.get("mime").cloned(), m.get("de").and_then(|d| d.as_str()) == Some(eu)));
        }
    }
    let perfil = perfil_texto();
    let mut v = Vec::new();
    for e in std::fs::read_dir(pasta("anexos")?).map_err(|e| e.to_string())?.flatten() {
        let nome = e.file_name().to_string_lossy().to_string();
        let Ok(m) = e.metadata() else { continue };
        if !nome_valido(&nome) || !m.is_file() { continue; }
        let (original, mime, meu) = info.remove(&nome).unwrap_or((None, None, false));
        let meu = meu || perfil.contains(&nome);
        v.push(serde_json::json!({ "nome": nome, "tam": m.len(), "ts": ms(&m), "original": original, "mime": mime, "meu": meu }));
    }
    v.sort_by_key(|x| std::cmp::Reverse(x["ts"].as_u64().unwrap_or(0)));
    Ok(serde_json::Value::Array(v))
}

/// Apaga um anexo guardado. Devolve os bytes liberados.
pub fn apagar_anexo(nome: &str) -> Result<u64, String> {
    let p = caminho(nome)?;
    let t = std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
    std::fs::remove_file(&p).map_err(|e| e.to_string())?;
    Ok(t)
}

/// Perfis guardados (foto e banner de quem já esteve online): id da pessoa, bytes e quando chegou.
pub fn lista_perfis() -> serde_json::Value {
    let mut por = std::collections::BTreeMap::<String, (u64, u64)>::new();
    for e in pasta("fotos").ok().and_then(|p| std::fs::read_dir(p).ok()).into_iter().flatten().flatten() {
        let n = e.file_name().to_string_lossy().to_string();
        let (Some(id), Ok(m)) = (n.strip_suffix(".txt"), e.metadata()) else { continue };
        let x = por.entry(id.strip_suffix("-b").unwrap_or(id).to_string()).or_default();
        x.0 += m.len();
        x.1 = x.1.max(ms(&m));
    }
    let mut v: Vec<_> = por.into_iter().map(|(id, (tam, ts))| serde_json::json!({ "id": id, "tam": tam, "ts": ts })).collect();
    v.sort_by_key(|x| std::cmp::Reverse(x["ts"].as_u64().unwrap_or(0)));
    serde_json::Value::Array(v)
}

/// Apaga a foto e o banner guardados de uma pessoa.
pub fn apagar_perfil(id: &str) -> Result<u64, String> {
    let mut t = 0;
    for dono in [id.to_string(), format!("{id}-b")] {
        let p = arquivo_foto(&dono)?;
        if let Ok(m) = std::fs::metadata(&p) { t += m.len(); let _ = std::fs::remove_file(&p); }
    }
    Ok(t)
}

#[cfg(test)]
mod teste_cifra {
    use super::*;
    #[test]
    fn conversa_cifrada_e_antiga() {
        let dir = std::env::temp_dir().join(format!("rvc-teste-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("c.json");
        gravar_cifrado(&p, "{\"msgs\":[\"olá\"]}").unwrap();
        let b = std::fs::read(&p).unwrap();
        assert!(b.starts_with(CIFRA) && !String::from_utf8_lossy(&b).contains("msgs"));
        assert_eq!(ler_cifrado(&p), "{\"msgs\":[\"olá\"]}");
        std::fs::write(&p, "{\"antiga\":1}").unwrap(); // versão antiga: texto aberto
        assert_eq!(ler_cifrado(&p), "{\"antiga\":1}");
        let mut ruim = CIFRA.to_vec(); ruim.extend(b"lixo");
        std::fs::write(&p, ruim).unwrap();
        assert_eq!(ler_cifrado(&p), "");
        assert!(dir.join("c.ilegivel").exists());
        let _ = std::fs::remove_dir_all(dir);
    }
}
