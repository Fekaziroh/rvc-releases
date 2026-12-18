// Sala: lado Rust.
// - Descobre o IP do Radmin (26.x.x.x).
// - Presenca por UDP 47800: anuncia a cada 2,5 s (broadcast + unicast para a lista de amigos)
//   e repassa para a interface o que chega de outros PCs da rede Radmin.
// - Sinalizacao WebRTC por TCP (porta 47801 ou seguinte livre), presa ao IP do Radmin.
//   Uma linha = uma mensagem JSON. A interface decide o que fazer com ela.
// - Perfil (nome, cor, amigos) salvo em arquivo, separado por "--perfil <nome>".
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4, TcpListener, TcpStream, UdpSocket};
use std::path::PathBuf;
#[cfg(windows)]
use std::os::windows::ffi::OsStrExt;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{sync_channel, SyncSender, TrySendError};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::Duration;
mod arquivos;
mod previa;
mod clima;
mod bandeja;
#[cfg(windows)]
mod sistema;
#[cfg(windows)]
mod captura;
#[cfg(windows)]
mod seletor;
#[cfg(windows)]
mod atividade;
#[cfg(windows)]
mod tailscale;
#[cfg(windows)]
mod mixer;
#[cfg(windows)]
mod som;
#[cfg(windows)]
mod transmissao;
#[cfg(windows)]
mod live_udp;
#[cfg(windows)]
mod aac;
#[cfg(windows)]
mod controle;
mod rede6;

use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

const PORTA_UDP: u16 = 47800;
const PORTA_TCP_BASE: u16 = 47801;
const MAX_UDP: usize = 8 * 1024;
const MAX_SINAL: u64 = 512 * 1024;
/// Conexões de sinalização abertas ao mesmo tempo (o grupo é pequeno: cada pessoa usa uma ou duas).
const MAX_CONEXOES: usize = 64;
/// Rede escolhida: Tailscale em vez do Radmin (Configurações > Rede).
static USAR_TS: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
fn usar_ts() -> bool {
    USAR_TS.load(std::sync::atomic::Ordering::Relaxed)
}
static CONEXOES: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

#[derive(Default)]
struct Rede {
    ip: Option<Ipv4Addr>,
    porta_tcp: Option<u16>,
    udp_envio: Option<Arc<UdpSocket>>,
    anuncio: Option<Value>,
    amigos: Vec<Ipv4Addr>,
    /// Só IPv6: socket da rede sem o Radmin, meu IPv6 da internet e os endereços dos amigos ([ip]:porta)
    r6: Option<Arc<rede6::Rede6>>,
    ip6: Option<std::net::Ipv6Addr>,
    amigos6: Vec<SocketAddr>,
    /// IP público (IPv4 sem VPN): socket, meu IP:porta como a internet vê, e os amigos (ip:porta)
    r4: Option<Arc<rede6::Rede6>>,
    ip4: Option<std::net::SocketAddrV4>,
    amigos4: Vec<SocketAddr>,
    saidas: HashMap<String, SyncSender<String>>,
    erro: Option<String>,
}

struct Estado {
    rede: Arc<Mutex<Rede>>,
    pasta: PathBuf,
    perfil: String,
    tela: Arc<Mutex<Tela>>,
    /// fechar a janela só esconde (o app fica na bandeja)
    fechar_bandeja: Arc<AtomicBool>,
    bandeja: Mutex<Option<bandeja::Bandeja>>,
    /// último "estou viva" da interface (ms desde o início), para perceber a interface travada
    vivo: Arc<AtomicU64>,
    /// o que sobrou da última vez: travamento ou sessão que não fechou direito
    pendente: Mutex<Value>,
}

static APP: OnceLock<AppHandle> = OnceLock::new();

fn ms_desde_inicio() -> u64 {
    static INICIO: OnceLock<std::time::Instant> = OnceLock::new();
    INICIO.get_or_init(std::time::Instant::now).elapsed().as_millis() as u64
}

fn log(nivel: &str, texto: &str) {
    #[cfg(windows)]
    sistema::registrar(nivel, texto);
}

/// Transmissão nativa de tela (captura + encoder da placa + servidor para quem assiste).
#[derive(Default)]
struct Tela {
    #[cfg(windows)]
    servidor: Option<Arc<transmissao::Servidor>>,
    #[cfg(windows)]
    captura: Option<captura::Captura>,
    #[cfg(windows)]
    som: Option<som::Som>,
    /// tela/janela sendo transmitida ("m:..." ou "j:...")
    fonte: Option<String>,
}

/// Endereço da rede virtual em uso (Radmin 26.x, ou Tailscale 100.64.0.0/10). O nome ficou da época só do Radmin.
pub(crate) fn eh_radmin(ip: &Ipv4Addr) -> bool {
    #[cfg(windows)]
    if usar_ts() {
        return tailscale::contem(ip);
    }
    ip.octets()[0] == 26
}

/// Pergunta ao Windows por qual endereco ele sairia para 26.0.0.1.
/// Se o Radmin estiver ligado, a rota 26.0.0.0/8 passa por ele e o endereco e o nosso 26.x.
fn ip_radmin() -> Option<Ipv4Addr> {
    #[cfg(windows)]
    if usar_ts() {
        return *tailscale::MEU.lock().unwrap();
    }
    let s = UdpSocket::bind("0.0.0.0:0").ok()?;
    s.connect("26.0.0.1:9").ok()?;
    match s.local_addr().ok()? {
        SocketAddr::V4(a) if eh_radmin(a.ip()) => Some(*a.ip()),
        _ => None,
    }
}

fn info_rede(r: &Rede, perfil: &str) -> Value {
    json!({
        "ip": r.ip.map(|i| i.to_string()),
        "porta": r.porta_tcp,
        "erro": r.erro,
        "perfil": perfil,
        "ip6": r.r6.as_ref().and(r.ip6).map(|i| i.to_string()),
        "porta6": r.r6.as_ref().map(|r6| r6.porta),
        "ip4": r.ip4.map(|a| a.ip().to_string()),
        "porta4": r.ip4.map(|a| a.port()),
    })
}

fn enviar_anuncio(r: &Rede) {
    // Só IPv6: a presença vai direto para os amigos com código (não precisa do Radmin)
    if let (Some(r6), Some(a), Some(ip6)) = (&r.r6, &r.anuncio, r.ip6) {
        let mut a = a.clone();
        a["app"] = json!("sala");
        a["v"] = json!(1);
        a["ip"] = json!(ip6.to_string());
        a["porta"] = json!(r6.porta);
        if let Ok(bytes) = serde_json::to_vec(&a) {
            if bytes.len() <= MAX_UDP {
                for amigo in &r.amigos6 {
                    let _ = r6.sock.send_to(&bytes, amigo);
                }
            }
        }
    }
    // IP público: a presença vai direto para os amigos com código
    if let (Some(r4), Some(a), Some(ip4)) = (&r.r4, &r.anuncio, r.ip4) {
        let mut a = a.clone();
        a["app"] = json!("sala");
        a["v"] = json!(1);
        a["ip"] = json!(ip4.ip().to_string());
        a["porta"] = json!(ip4.port());
        if let Ok(bytes) = serde_json::to_vec(&a) {
            if bytes.len() <= MAX_UDP {
                for amigo in &r.amigos4 {
                    let _ = r4.sock.send_to(&bytes, amigo);
                }
            }
        }
    }
    let (Some(tx), Some(a), Some(ip), Some(porta)) = (&r.udp_envio, &r.anuncio, r.ip, r.porta_tcp) else {
        return;
    };
    let mut a = a.clone();
    a["app"] = json!("sala");
    a["v"] = json!(1);
    a["ip"] = json!(ip.to_string());
    a["porta"] = json!(porta);
    let Ok(bytes) = serde_json::to_vec(&a) else { return };
    if bytes.len() > MAX_UDP {
        return;
    }
    let _ = tx.send_to(&bytes, (Ipv4Addr::BROADCAST, PORTA_UDP));
    let _ = tx.send_to(&bytes, (Ipv4Addr::new(26, 255, 255, 255), PORTA_UDP));
    // Tailscale não repassa broadcast: um a um para os PCs que ele mostra online
    #[cfg(windows)]
    if usar_ts() {
        for p in tailscale::PARES.lock().unwrap().iter() {
            let _ = tx.send_to(&bytes, (*p, PORTA_UDP));
        }
    }
    for amigo in &r.amigos {
        if *amigo != ip {
            let _ = tx.send_to(&bytes, (*amigo, PORTA_UDP));
        }
    }
}

static UDP_RX: AtomicBool = AtomicBool::new(false);

fn iniciar_udp(app: AppHandle, ip: Ipv4Addr) -> std::io::Result<UdpSocket> {
    use socket2::{Domain, Protocol, Socket, Type};
    // Envia: preso ao IP do Radmin, para o broadcast sair pela interface certa.
    let tx = UdpSocket::bind((ip, 0))?;
    tx.set_broadcast(true)?;
    // Recebe: uma vez só (escuta em todas as interfaces e o filtro segue a rede escolhida). Antes, cada troca
    // Radmin/Tailscale ou nova tentativa abria mais um receptor, e cada anúncio chegava duas, três vezes.
    if UDP_RX.load(std::sync::atomic::Ordering::SeqCst) {
        return Ok(tx);
    }
    // Recebe: todas as interfaces, porta compartilhada (permite 2 instancias no mesmo PC).
    let s = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP))?;
    s.set_reuse_address(true)?;
    s.set_broadcast(true)?;
    s.bind(&SocketAddr::from((Ipv4Addr::UNSPECIFIED, PORTA_UDP)).into())?;
    let rx: UdpSocket = s.into();
    UDP_RX.store(true, std::sync::atomic::Ordering::SeqCst);

    thread::spawn(move || {
        let mut buf = vec![0u8; MAX_UDP + 1];
        let mut contagem: HashMap<Ipv4Addr, (std::time::Instant, u32)> = HashMap::new();
        loop {
            let (n, de) = match rx.recv_from(&mut buf) {
                Ok(v) => v,
                Err(_) => {
                    thread::sleep(Duration::from_millis(50));
                    continue;
                }
            };
            if n > MAX_UDP {
                continue;
            }
            let SocketAddr::V4(de) = de else { continue };
            if !eh_radmin(de.ip()) {
                continue;
            }
            // enxurrada de pacotes de um mesmo IP não chega na interface
            let agora = std::time::Instant::now();
            let e = contagem.entry(*de.ip()).or_insert((agora, 0));
            if agora.duration_since(e.0) > Duration::from_secs(1) { *e = (agora, 0); }
            e.1 += 1;
            if e.1 > 20 { continue; }
            if contagem.len() > 1024 { contagem.clear(); }
            let Ok(v) = serde_json::from_slice::<Value>(&buf[..n]) else { continue };
            if v.get("app").and_then(|a| a.as_str()) != Some("sala") {
                continue;
            }
            let _ = app.emit("presenca", json!({ "ip": de.ip().to_string(), "dados": v }));
        }
    });

    Ok(tx)
}

fn ler_conexao(app: AppHandle, c: TcpStream) {
    let Ok(SocketAddr::V4(de)) = c.peer_addr() else { return };
    if !eh_radmin(de.ip()) {
        return;
    }
    // conexão parada por 10 min fecha (quem manda reconecta sozinho); evita acumular conexões esquecidas
    let _ = c.set_read_timeout(Some(Duration::from_secs(600)));
    let mut leitor = BufReader::new(c);
    let (mut janela, mut n_msgs) = (std::time::Instant::now(), 0u32);
    loop {
        let mut linha = String::new();
        let n = match Read::by_ref(&mut leitor).take(MAX_SINAL).read_line(&mut linha) {
            Ok(n) => n,
            Err(_) => return,
        };
        if n == 0 || !linha.ends_with('\n') {
            return; // fechou, ou mensagem grande demais
        }
        let msg = linha.trim_end();
        if msg.is_empty() {
            continue;
        }
        // mais de 300 mensagens em 2 s numa conexão: é enxurrada, fecha
        if janela.elapsed() > Duration::from_secs(2) { janela = std::time::Instant::now(); n_msgs = 0; }
        n_msgs += 1;
        if n_msgs > 300 {
            log("aviso", &format!("muitas mensagens de {}: conexão fechada", de.ip()));
            return;
        }
        // pedido de anexo de uma conversa: responde e fecha
        if let Some(nome) = msg.strip_prefix("ARQ ") {
            arquivos::servir(nome, leitor.get_mut());
            return;
        }
        let _ = app.emit("sinal", json!({ "ip": de.ip().to_string(), "msg": msg }));
    }
}

static POR_IP: OnceLock<Mutex<HashMap<std::net::IpAddr, usize>>> = OnceLock::new();
fn por_ip() -> std::sync::MutexGuard<'static, HashMap<std::net::IpAddr, usize>> {
    POR_IP.get_or_init(Default::default).lock().unwrap_or_else(|e| e.into_inner())
}
const MAX_POR_IP: usize = 12;

fn iniciar_tcp(app: AppHandle, ip: Ipv4Addr) -> Option<u16> {
    for porta in PORTA_TCP_BASE..PORTA_TCP_BASE + 20 {
        if let Ok(l) = TcpListener::bind((ip, porta)) {
            thread::spawn(move || {
                for c in l.incoming().flatten() {
                    use std::sync::atomic::Ordering as O;
                    if CONEXOES.load(O::SeqCst) >= MAX_CONEXOES {
                        continue; // fecha na hora (o "c" sai daqui)
                    }
                    // por pessoa também: uma só abrindo dezenas de conexões paradas lotava o limite e ninguém mais chamava
                    let Ok(de) = c.peer_addr().map(|a| a.ip()) else { continue };
                    {
                        let mut m = por_ip();
                        let n = m.entry(de).or_insert(0);
                        if *n >= MAX_POR_IP {
                            continue;
                        }
                        *n += 1;
                    }
                    CONEXOES.fetch_add(1, O::SeqCst);
                    let app = app.clone();
                    thread::spawn(move || {
                        ler_conexao(app, c);
                        CONEXOES.fetch_sub(1, O::SeqCst);
                        let mut m = por_ip();
                        if let Some(n) = m.get_mut(&de) {
                            *n = n.saturating_sub(1);
                            if *n == 0 {
                                m.remove(&de);
                            }
                        }
                    });
                }
            });
            return Some(porta);
        }
    }
    None
}

/// Uma fila por destino: as mensagens saem na ordem em que foram pedidas, numa conexao reaproveitada.
/// A fila tem limite: um destino que não responde (3 s por tentativa) não acumula memória sem fim.
fn criar_saida(dest: SocketAddrV4) -> SyncSender<String> {
    let (tx, rx) = sync_channel::<String>(256);
    thread::spawn(move || {
        let mut con: Option<TcpStream> = None;
        for msg in rx {
            // a conexão guardada pode ter morrido (o app do outro lado reiniciou, por exemplo, ao atualizar):
            // escrever nela "dá certo" e a mensagem se perde em silêncio. Espia antes; se fechou, reconecta.
            if let Some(c) = &con {
                let _ = c.set_nonblocking(true);
                let mut b = [0u8; 1];
                let morta = match c.peek(&mut b) {
                    Ok(0) => true,                                                   // o outro lado fechou
                    Ok(_) => false,                                                  // (não esperamos dados nesta direção)
                    Err(e) => e.kind() != std::io::ErrorKind::WouldBlock,            // reset, etc.
                };
                let _ = c.set_nonblocking(false);
                if morta {
                    con = None;
                }
            }
            for _ in 0..2 {
                if con.is_none() {
                    con = TcpStream::connect_timeout(&dest.into(), Duration::from_secs(3)).ok();
                    if let Some(c) = &con {
                        let _ = c.set_nodelay(true);
                        let _ = c.set_write_timeout(Some(Duration::from_secs(5)));
                    }
                }
                let Some(c) = con.as_mut() else { break };
                if c.write_all(msg.as_bytes()).and_then(|_| c.write_all(b"\n")).is_ok() {
                    break;
                }
                con = None;
            }
        }
    });
    tx
}

fn vigiar_rede(app: AppHandle, rede: Arc<Mutex<Rede>>, perfil: String) {
    let mut ultimo_aviso = Value::Null;
    #[cfg(windows)]
    let mut volta: u32 = 0;
    loop {
        // IPv6 da internet: pode mudar de tempos em tempos (o Windows troca o endereço temporário)
        let ip6 = live_udp::meu_ipv6();
        {
            let mut r = rede.lock().unwrap();
            r.ip6 = ip6;
            if r.r6.is_none() && ip6.is_some() {
                r.r6 = rede6::abrir(app.clone(), MAX_UDP, MAX_SINAL as usize);
                if let Some(r6) = &r.r6 {
                    log("info", &format!("IPv6 da internet disponível (porta {})", r6.porta));
                }
            }
        }
        #[cfg(windows)]
        {
            volta = volta.wrapping_add(1);
            if volta % 4 == 1 && usar_ts() && tailscale::instalado() {
                tailscale::atualizar();
            }
        }
        let precisa = rede.lock().unwrap().ip.is_none();
        if precisa {
            if let Some(ip) = ip_radmin() {
                let udp = iniciar_udp(app.clone(), ip);
                // sem o UDP não adianta abrir o TCP: a cada tentativa ficava mais um ouvinte preso numa porta
                let tcp = if udp.is_ok() { iniciar_tcp(app.clone(), ip) } else { None };
                let mut r = rede.lock().unwrap();
                match (udp, tcp) {
                    (Ok(tx), Some(porta)) => {
                        r.ip = Some(ip);
                        r.porta_tcp = Some(porta);
                        r.udp_envio = Some(Arc::new(tx));
                        r.erro = None;
                        log("info", &format!("{} conectado (porta {porta})", if usar_ts() { "Tailscale" } else { "Radmin" }));
                    }
                    (Err(e), _) => r.erro = Some(format!("Nao consegui abrir a porta UDP {PORTA_UDP}: {e}")),
                    (_, None) => r.erro = Some("Nao achei porta TCP livre entre 47801 e 47820".into()),
                }
                if let Some(e) = &r.erro {
                    log("erro", e);
                }
            } else {
                let mut r = rede.lock().unwrap();
                if r.erro.is_none() {
                    log("aviso", if usar_ts() { "Tailscale não está conectado" } else { "Radmin VPN não está conectado" });
                }
                r.erro = Some(if usar_ts() { "Tailscale nao esta conectado" } else { "Radmin VPN nao esta conectado" }.into());
            }
        }
        {
            let r = rede.lock().unwrap();
            enviar_anuncio(&r);
            let info = info_rede(&r, &perfil);
            if info != ultimo_aviso {
                let _ = app.emit("rede", info.clone());
                ultimo_aviso = info;
            }
        }
        thread::sleep(Duration::from_millis(2500));
    }
}

// ---------------- comandos chamados pela interface ----------------

/// Conexão > IP público: abre o socket e descobre o IP:porta da internet (uma vez; ~1 s).
#[tauri::command]
async fn abrir_ip_publico(app: AppHandle, estado: State<'_, Estado>) -> Result<Value, String> {
    let rede = estado.rede.clone();
    let perfil = estado.perfil.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if rede.lock().unwrap().r4.is_none() {
            let Some((r4, fora)) = rede6::abrir4(app.clone(), MAX_UDP, MAX_SINAL as usize) else {
                log("aviso", "IP público: o STUN não respondeu");
                return Err("sem IP público".to_string());
            };
            let mut r = rede.lock().unwrap();
            if r.r4.is_some() {
                r4.parar.store(true, std::sync::atomic::Ordering::Relaxed); // outra chamada abriu antes: este fecha
            } else {
                log("info", "IP público disponível");
                r.r4 = Some(r4);
                r.ip4 = Some(fora);
            }
        }
        let info = info_rede(&rede.lock().unwrap(), &perfil);
        let _ = app.emit("rede", info.clone());
        Ok(info)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Passar o controle: entrada de quem está no controle, aplicada só no que está sendo transmitido.
#[cfg(windows)]
#[tauri::command]
fn injetar_controle(fonte: String, evs: Vec<controle::Ev>) -> bool {
    evs.len() > 64 || controle::injetar(&fonte, &evs)
}
#[cfg(windows)]
#[tauri::command]
fn soltar_controle() { controle::soltar(); }
#[cfg(windows)]
#[tauri::command]
fn controle_vigem() -> bool { controle::vigem() }
#[cfg(windows)]
#[tauri::command]
async fn controle_pads(n: usize) -> Result<usize, String> {
    tauri::async_runtime::spawn_blocking(move || controle::pads(n)).await.map_err(|e| e.to_string())?
}
#[cfg(windows)]
#[tauri::command]
fn controle_pad(i: usize, g: controle::Gp) { controle::pad(i, &g) }

/// Saiu do IP público: para de escutar (o socket fecha quando o laço de leitura termina, em até 1 s).
#[tauri::command]
fn fechar_ip_publico(app: AppHandle, estado: State<Estado>) {
    let mut r = estado.rede.lock().unwrap();
    if let Some(r4) = r.r4.take() {
        r4.parar.store(true, std::sync::atomic::Ordering::Relaxed);
        r.ip4 = None;
        log("info", "IP público fechado");
        let _ = app.emit("rede", info_rede(&r, &estado.perfil));
    }
}

/// Troca a rede virtual (Radmin / Tailscale): o laço da rede reconecta no IP novo em até 2,5 s.
// shortcut: o servidor TCP do IP antigo fica aberto até fechar o app (recusa quem não é da rede nova); trocar de rede é raro
#[tauri::command]
async fn definir_rede_virtual(estado: State<'_, Estado>, tailscale: bool) -> Result<(), String> {
    if USAR_TS.swap(tailscale, std::sync::atomic::Ordering::SeqCst) != tailscale {
        #[cfg(windows)]
        if tailscale {
            let _ = tauri::async_runtime::spawn_blocking(tailscale::atualizar).await;
        }
        let mut r = estado.rede.lock().unwrap();
        r.ip = None;
        r.udp_envio = None;
        r.erro = None;
        log("info", if tailscale { "rede: Tailscale" } else { "rede: Radmin" });
    }
    Ok(())
}

#[tauri::command]
async fn tailscale_estado() -> Value {
    #[cfg(windows)]
    {
        if !tailscale::instalado() {
            return json!({ "instalado": false });
        }
        let _ = tauri::async_runtime::spawn_blocking(tailscale::atualizar).await;
        let ip = *tailscale::MEU.lock().unwrap();
        json!({ "instalado": true, "estado": *tailscale::ESTADO.lock().unwrap(), "ip": ip.map(|x| x.to_string()), "pares": tailscale::PARES.lock().unwrap().len() })
    }
    #[cfg(not(windows))]
    Value::Null
}

#[tauri::command]
fn rede_info(estado: State<Estado>) -> Value {
    info_rede(&estado.rede.lock().unwrap(), &estado.perfil)
}

#[tauri::command]
fn anunciar(estado: State<Estado>, dados: Value) -> Result<(), String> {
    if !dados.is_object() {
        return Err("anuncio invalido".into());
    }
    let mut r = estado.rede.lock().unwrap();
    r.anuncio = Some(dados);
    enviar_anuncio(&r);
    Ok(())
}

#[tauri::command]
fn definir_amigos(estado: State<Estado>, ips: Vec<String>) {
    let lista: Vec<Ipv4Addr> = ips
        .iter()
        .filter_map(|s| s.trim().parse::<Ipv4Addr>().ok())
        .filter(eh_radmin)
        .take(64)
        .collect();
    // "[2804:...]:47800": amigos por IPv6 (vêm do código de conexão)
    let lista6: Vec<SocketAddr> = ips
        .iter()
        .filter_map(|s| s.trim().parse::<SocketAddr>().ok())
        .filter(|a| matches!(a, SocketAddr::V6(v) if live_udp::ipv6_da_internet(v.ip()) && v.port() != 0))
        .take(64)
        .collect();
    // "1.2.3.4:47830": amigos pelo IP público (também do código)
    let lista4: Vec<SocketAddr> = ips
        .iter()
        .filter_map(|s| s.trim().parse::<SocketAddr>().ok())
        .filter(|a| matches!(a, SocketAddr::V4(v) if previa::publico(&std::net::IpAddr::V4(*v.ip())) && v.port() != 0))
        .take(64)
        .collect();
    let mut r = estado.rede.lock().unwrap();
    r.amigos = lista;
    r.amigos6 = lista6;
    r.amigos4 = lista4;
}

#[tauri::command]
fn enviar_sinal(estado: State<Estado>, ip: String, porta: u16, msg: String) -> Result<(), String> {
    if let Ok(v6) = ip.parse::<std::net::Ipv6Addr>() {
        if !live_udp::ipv6_da_internet(&v6) || porta == 0 {
            return Err("so IPv6 da internet".into());
        }
        if msg.len() as u64 >= MAX_SINAL || msg.contains('\n') || msg.starts_with("ARQ ") {
            return Err("mensagem invalida".into());
        }
        let r6 = estado.rede.lock().unwrap().r6.clone().ok_or("sem IPv6")?;
        r6.enviar(SocketAddr::new(std::net::IpAddr::V6(v6), porta), msg);
        return Ok(());
    }
    let ip: Ipv4Addr = ip.parse().map_err(|_| "ip invalido".to_string())?;
    // IP público (sem VPN): pelo socket do IPv4 da internet
    if previa::publico(&std::net::IpAddr::V4(ip)) {
        if porta == 0 || msg.len() as u64 >= MAX_SINAL || msg.contains('\n') || msg.starts_with("ARQ ") {
            return Err("mensagem invalida".into());
        }
        let r4 = estado.rede.lock().unwrap().r4.clone().ok_or("sem IP público")?;
        r4.enviar(SocketAddr::new(std::net::IpAddr::V4(ip), porta), msg);
        return Ok(());
    }
    if !eh_radmin(&ip) {
        return Err("so enderecos da rede Radmin".into());
    }
    if msg.len() as u64 >= MAX_SINAL || msg.contains('\n') {
        return Err("mensagem invalida".into());
    }
    let chave = format!("{ip}:{porta}");
    let mut r = estado.rede.lock().unwrap();
    let dest = SocketAddrV4::new(ip, porta);
    if r.saidas.len() > 200 && !r.saidas.contains_key(&chave) {
        r.saidas.clear(); // destinos antigos: as filas terminam o que têm e as threads saem
    }
    let tx = r.saidas.entry(chave.clone()).or_insert_with(|| criar_saida(dest));
    match tx.try_send(msg) {
        Ok(()) => {}
        Err(TrySendError::Full(_)) => return Err("fila cheia".into()),
        Err(TrySendError::Disconnected(m)) => {
            let novo = criar_saida(dest);
            let _ = novo.try_send(m);
            r.saidas.insert(chave, novo);
        }
    }
    Ok(())
}

// ---------------- live em janela separada ----------------

/// Pasta e opções do WebView2 da janela principal: as janelas novas precisam das mesmas.
static JANELA_CFG: OnceLock<(PathBuf, String)> = OnceLock::new();
static VISORES: AtomicU64 = AtomicU64::new(0);

/// Abre uma live numa janela própria (ela conecta direto em quem transmite).
/// `flutuante`: pequena e sempre por cima das outras janelas (para ver jogando).
/// (async: criar janela num comando síncrono trava o Windows)
#[tauri::command]
async fn abrir_visor(app: AppHandle, ip: String, porta: u16, chave: String, nome: String, flutuante: bool, saida: String, udp: Option<bool>, diretos: Option<Vec<String>>, surdo: Option<bool>) -> Result<String, String> {
    // caminhos diretos (IPv6 / IPv4 da internet) para tentar antes do Radmin
    let diretos: Vec<String> = diretos.unwrap_or_default().iter().filter_map(|d| d.parse::<std::net::SocketAddr>().ok())
        .filter(|a| previa::publico(&a.ip()) && a.port() != 0).take(3).map(|a| a.to_string()).collect();
    if chave.len() != 32 || !chave.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("código da live inválido".into());
    }
    let ip: std::net::IpAddr = ip.parse().map_err(|_| "ip invalido".to_string())?;
    let ok = match ip {
        std::net::IpAddr::V4(v4) => eh_radmin(&v4) || v4.is_loopback(),
        std::net::IpAddr::V6(v6) => live_udp::ipv6_da_internet(&v6),
    };
    if !ok {
        return Err("so enderecos da rede Radmin ou IPv6 da internet".into());
    }
    let (pasta, args) = JANELA_CFG.get().ok_or("janela principal ainda não abriu")?;
    let nome: String = nome.chars().filter(|c| !c.is_control()).take(40).collect();
    let rotulo = format!("visor-{}", VISORES.fetch_add(1, Ordering::Relaxed));
    let cod = |s: &str| s.bytes().map(|b| if b.is_ascii_alphanumeric() { (b as char).to_string() } else { format!("%{b:02X}") }).collect::<String>();
    let url = format!("visor.html?ip={ip}&porta={porta}&chave={chave}&nome={}&saida={}&udp={}&diretos={}&surdo={}", cod(&nome), cod(&saida), udp.unwrap_or(false) as u8, cod(&diretos.join(",")), surdo.unwrap_or(false) as u8);
    let (w, h) = if flutuante { (480.0, 290.0) } else { (1280.0, 760.0) };
    WebviewWindowBuilder::new(&app, &rotulo, WebviewUrl::App(url.into()))
        .on_navigation(so_do_app)
        .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
        .title(format!("{nome} · RVC!"))
        .inner_size(w, h)
        .min_inner_size(240.0, 150.0)
        .always_on_top(flutuante)
        .data_directory(pasta.clone())
        .additional_browser_args(args)
        .build()
        .map_err(|e| e.to_string())?;
    #[cfg(windows)]
    if let Some(j) = app.get_webview_window(&rotulo) {
        sem_modo_menu(&j);
    }
    Ok(rotulo)
}

// ---------------- aviso no canto da tela (janelinha) e cutucada ----------------

static AVISO_DADOS: Mutex<Option<Value>> = Mutex::new(None);

/// Mostra o aviso no canto de baixo da tela (sobe, fica uns segundos e some). Se já estiver aberto, troca o conteúdo.
/// (async: criar janela num comando síncrono trava o Windows)
#[tauri::command]
async fn mostrar_aviso(app: AppHandle, dados: Value) -> Result<(), String> {
    if !dados.is_object() || dados.to_string().len() > 300_000 {
        return Err("aviso inválido".into());
    }
    // jogo em tela cheia: aviso por cima pode minimizar o jogo (tela cheia exclusiva) ou atrapalhar.
    // 3 = Direct3D exclusivo (nada aparece), 2 = app em tela cheia e 4 = apresentação (só chamada aparece)
    #[cfg(windows)]
    {
        let chamada = dados.get("chamada").and_then(|v| v.as_bool()).unwrap_or(false);
        let q = unsafe { windows::Win32::UI::Shell::SHQueryUserNotificationState() }.map(|s| s.0).unwrap_or(0);
        if q == 3 || (!chamada && (q == 2 || q == 4)) {
            return Ok(());
        }
    }
    *AVISO_DADOS.lock().unwrap() = Some(dados.clone());
    if let Some(j) = app.get_webview_window("aviso") {
        // já aberta: troca o conteúdo (JSON é um literal válido de JavaScript)
        let _ = j.eval(format!("mostrar({dados})"));
        return Ok(());
    }
    let (pasta, args) = JANELA_CFG.get().ok_or("janela principal ainda não abriu")?;
    // 20 px a mais que o cartão: a sombra cabe dentro da janela (antes era cortada e ficava quadrada)
    let (w, h) = (350.0, 132.0);
    let mut b = WebviewWindowBuilder::new(&app, "aviso", WebviewUrl::App("aviso.html".into()))
        .on_navigation(so_do_app)
        .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
        .title("RVC!")
        .inner_size(w, h)
        .resizable(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .skip_taskbar(true)
        .always_on_top(true)
        .focused(false)
        .visible(false)
        .data_directory(pasta.clone())
        .additional_browser_args(args);
    // canto de baixo à direita da área de trabalho (acima da barra de tarefas)
    if let Ok(Some(m)) = app.primary_monitor() {
        let s = m.scale_factor();
        let area = m.work_area();
        let x = (area.position.x as f64 + area.size.width as f64) / s - w - 4.0;
        let y = (area.position.y as f64 + area.size.height as f64) / s - h;
        b = b.position(x, y);
    }
    let j = b.build().map_err(|e| e.to_string())?;
    #[cfg(windows)]
    sem_modo_menu(&j);
    Ok(())
}

/// A janelinha pede o conteúdo quando termina de abrir.
#[tauri::command]
fn aviso_dados() -> Value {
    AVISO_DADOS.lock().unwrap().clone().unwrap_or(Value::Null)
}

/// Clicou no aviso: traz o RVC! e abre a conversa.
#[tauri::command]
fn aviso_clicado(app: AppHandle, alvo: String) {
    bandeja::mostrar(&app);
    let _ = app.emit_to("main", "aviso-clicado", alvo);
    if let Some(j) = app.get_webview_window("aviso") {
        let _ = j.hide();
    }
}

/// Botão da ligação no aviso: Atender traz o RVC!; Recusar não mexe na tela.
#[tauri::command]
fn aviso_acao(app: AppHandle, acao: String) {
    if acao == "atender" {
        bandeja::mostrar(&app);
    }
    let _ = app.emit_to("main", "aviso-acao", acao);
    if let Some(j) = app.get_webview_window("aviso") {
        let _ = j.hide();
    }
}

/// A ligação acabou (atendeu, recusou, cancelaram): o aviso some.
#[tauri::command]
fn aviso_esconder(app: AppHandle) {
    if let Some(j) = app.get_webview_window("aviso") {
        let _ = j.eval("esconder()");
    }
}

/// Mensagem privada ou menção com o app fora de foco: o ícone pisca na barra de tarefas até abrir o app.
#[tauri::command]
fn piscar_barra(app: AppHandle) {
    let Some(j) = app.get_webview_window("main") else { return };
    if !j.is_focused().unwrap_or(true) {
        let _ = j.request_user_attention(Some(tauri::UserAttentionType::Informational));
    }
}

/// Cutucada: a janela dá uma tremidinha (se estiver à vista) e pisca na barra de tarefas.
#[tauri::command]
fn tremer_janela(app: AppHandle) {
    let Some(j) = app.get_webview_window("main") else { return };
    if !j.is_focused().unwrap_or(false) {
        let _ = j.request_user_attention(Some(tauri::UserAttentionType::Critical));
    }
    if !j.is_visible().unwrap_or(false) || j.is_minimized().unwrap_or(true) || j.is_maximized().unwrap_or(false) || j.is_fullscreen().unwrap_or(false) {
        return;
    }
    let Ok(base) = j.outer_position() else { return };
    let s = j.scale_factor().unwrap_or(1.0);
    thread::spawn(move || {
        for (dx, dy) in [(-9, 0), (9, -2), (-7, 2), (7, 0), (-5, -1), (5, 1), (-2, 0), (0, 0)] {
            let _ = j.set_position(tauri::PhysicalPosition::new(base.x + (dx as f64 * s) as i32, base.y + (dy as f64 * s) as i32));
            thread::sleep(Duration::from_millis(45));
        }
    });
}

// ---------------- conversas e anexos ----------------

/// Recebe os bytes de um arquivo escolhido na conversa (corpo cru, cabeçalho "x-ext" com a extensão).
#[tauri::command]
async fn anexo_gravar(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(dados) = request.body() else {
        return Err("sem dados".into());
    };
    if dados.len() as u64 > arquivos::MAX_ANEXO {
        return Err("arquivo grande demais".into());
    }
    let ext = request.headers().get("x-ext").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    let dados = dados.to_vec();
    // até 200 MB no disco: fora da linha da janela
    tauri::async_runtime::spawn_blocking(move || arquivos::gravar(&ext, &dados)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn anexo_baixar(app: AppHandle, ip: String, porta: u16, nome: String, maximo: Option<u64>) -> Result<u64, String> {
    let ip: Ipv4Addr = ip.parse().map_err(|_| "ip invalido".to_string())?;
    if !eh_radmin(&ip) {
        return Err("so enderecos da rede Radmin".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        arquivos::baixar(ip, porta, &nome, maximo, |feito, total| {
            let _ = app.emit("anexo-prog", json!({ "nome": nome, "feito": feito, "total": total }));
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn anexo_tem(nome: String) -> Option<u64> {
    arquivos::existe(&nome)
}

/// Abre com o programa padrão do Windows (ou mostra na pasta).
#[tauri::command]
fn anexo_abrir(nome: String, pasta: bool) -> Result<(), String> {
    let p = arquivos::caminho(&nome)?;
    if !p.exists() {
        return Err("arquivo não encontrado".into());
    }
    let pasta = pasta || !arquivos::abre_direto(&nome);
    let mut cmd = std::process::Command::new("explorer");
    if pasta { cmd.arg(format!("/select,{}", p.display())); } else { cmd.arg(&p); }
    cmd.spawn().map(|_| ()).map_err(|e| e.to_string())
}

/// Copia o anexo para Downloads com o nome original e mostra na pasta.
#[tauri::command]
async fn anexo_salvar(app: AppHandle, nome: String, original: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || anexo_salvar_agora(app, nome, original)).await.map_err(|e| e.to_string())?
}
fn anexo_salvar_agora(app: AppHandle, nome: String, original: String) -> Result<String, String> {
    let p = arquivos::caminho(&nome)?;
    let limpo: String = original.chars().filter(|c| !"\\/:*?\"<>|".contains(*c) && !c.is_control()).take(120).collect();
    let limpo = if limpo.trim().is_empty() { nome.clone() } else { limpo.trim().to_string() };
    let pasta = app.path().download_dir().map_err(|e| e.to_string())?;
    let mut destino = pasta.join(&limpo);
    let mut i = 1;
    while destino.exists() {
        let (base, ext) = limpo.rsplit_once('.').map(|(b, e)| (b.to_string(), format!(".{e}"))).unwrap_or((limpo.clone(), String::new()));
        destino = pasta.join(format!("{base} ({i}){ext}"));
        i += 1;
    }
    std::fs::copy(&p, &destino).map_err(|e| e.to_string())?;
    let _ = std::process::Command::new("explorer").arg(format!("/select,{}", destino.display())).spawn();
    Ok(destino.display().to_string())
}

#[tauri::command]
fn foto_guardar(dono: String, id: String, foto: String, max: usize) -> Result<(), String> {
    arquivos::guardar_foto(&dono, &id, &foto, max)
}

#[tauri::command]
fn fotos_limite(max: usize) {
    arquivos::podar_fotos(max);
}

#[tauri::command]
fn jogos_guardar(dono: String, l: Vec<(String, String, String)>) -> Result<(), String> {
    arquivos::guardar_jogos(&dono, &l)
}

#[tauri::command]
fn jogos_ler(dono: String) -> Vec<(String, String, String)> {
    arquivos::ler_jogos(&dono)
}

#[tauri::command]
fn foto_ler(dono: String) -> Value {
    arquivos::ler_foto(&dono).map(|(id, foto)| json!({ "id": id, "foto": foto })).unwrap_or(Value::Null)
}

#[tauri::command]
async fn conversa_ler(conv: String) -> Result<String, String> {
    arquivos::pela_fila(move || arquivos::ler_conversa(&conv)).await?
}

/// Volta na hora (a fila grava na ordem em que chegou); só recusa o que nem cabe.
#[tauri::command]
fn conversa_gravar(conv: String, conteudo: String) -> Result<(), String> {
    arquivos::conferir_conversa(&conv, &conteudo)?;
    arquivos::na_fila(move || {
        if let Err(e) = arquivos::gravar_conversa(&conv, &conteudo) {
            log("aviso", &format!("gravar conversa: {e}"));
        }
    });
    Ok(())
}

#[tauri::command]
async fn armazenamento_uso() -> Value {
    arquivos::pela_fila(arquivos::uso).await.unwrap_or(Value::Null)
}

#[tauri::command]
async fn armazenamento_apagar_anexos(eu: String) -> Result<u64, String> {
    arquivos::pela_fila(move || arquivos::apagar_anexos(&eu)).await?
}

#[tauri::command]
async fn armazenamento_lista(eu: String) -> Result<Value, String> {
    arquivos::pela_fila(move || arquivos::lista_anexos(&eu)).await?
}

#[tauri::command]
fn armazenamento_apagar(nome: String) -> Result<u64, String> {
    arquivos::apagar_anexo(&nome)
}

#[tauri::command]
fn perfis_guardados() -> Value {
    arquivos::lista_perfis()
}

#[tauri::command]
fn perfil_guardado_apagar(id: String) -> Result<u64, String> {
    arquivos::apagar_perfil(&id)
}

#[tauri::command]
async fn conversa_apagar(conv: String) -> Result<u64, String> {
    arquivos::pela_fila(move || arquivos::apagar_conversa(&conv)).await?
}

/// Clima (opcional): procurar a cidade e o tempo agora. Fora da janela para não travar.
#[tauri::command]
async fn clima_cidade(nome: String) -> Value {
    tauri::async_runtime::spawn_blocking(move || clima::buscar_cidade(&nome)).await.unwrap_or(Value::Null)
}
#[tauri::command]
async fn clima_agora(lat: f64, lon: f64) -> Value {
    tauri::async_runtime::spawn_blocking(move || clima::agora(lat, lon)).await.unwrap_or(Value::Null)
}

/// Live repassada: este PC recebe a live de quem transmite e reenvia para alguns espectadores
/// (quem transmite manda uma cópia a menos por pessoa repassada). Um repasse por vez.
#[cfg(windows)]
static REPASSE: Mutex<Option<(String, Arc<transmissao::Servidor>, Arc<AtomicBool>)>> = Mutex::new(None);

#[cfg(windows)]
#[tauri::command]
async fn repassar_live(estado: State<'_, Estado>, ip: String, porta: u16, chave: String) -> Result<Value, String> {
    let origem = format!("{ip}:{porta}/{chave}");
    if !chave.chars().all(|c| c.is_ascii_alphanumeric()) || chave.len() > 64 {
        return Err("código inválido".into());
    }
    let destino: Ipv4Addr = ip.parse().map_err(|_| "ip inválido")?;
    if !eh_radmin(&destino) {
        return Err("só na rede Radmin".into());
    }
    let local = estado.rede.lock().unwrap().ip.ok_or("Radmin VPN não está conectado")?;
    // abrir o servidor consulta o STUN (DNS e até 1 s de espera): fora da linha da janela, que congelava
    tauri::async_runtime::spawn_blocking(move || {
        let mut g = REPASSE.lock().unwrap();
        if let Some((o, srv, _)) = g.as_ref() {
            if *o == origem {
                return Ok(json!({ "porta": srv.porta, "chave": srv.chave }));
            }
        }
        if let Some((_, srv, parar)) = g.take() {
            parar.store(true, std::sync::atomic::Ordering::SeqCst);
            srv.fechar();
        }
        let srv = transmissao::Servidor::iniciar(local)?;
        let parar = Arc::new(AtomicBool::new(false));
        let (s2, p2) = (srv.clone(), parar.clone());
        let url = format!("ws://{origem}");
        std::thread::spawn(move || {
            use std::sync::atomic::Ordering;
            // a conexão com quem transmite caiu (rede, Radmin piscando): conecta de novo em vez de deixar o repasse morto
            let mut falhas = 0;
            while !p2.load(Ordering::SeqCst) {
                let Ok((mut ws, _)) = tungstenite::connect(&url) else {
                    falhas += 1;
                    if falhas > 15 {
                        break; // 30 s sem conseguir: a live acabou
                    }
                    std::thread::sleep(std::time::Duration::from_secs(2));
                    continue;
                };
                falhas = 0;
                if let tungstenite::stream::MaybeTlsStream::Plain(s) = ws.get_ref() {
                    let _ = s.set_read_timeout(Some(std::time::Duration::from_secs(1)));
                    let _ = s.set_nodelay(true);
                }
                let mut sem_nada = 0;
                while !p2.load(Ordering::SeqCst) {
                    match ws.read() {
                        Ok(tungstenite::Message::Binary(b)) => {
                            sem_nada = 0;
                            s2.repassar(Arc::new(b.to_vec()));
                        }
                        Ok(tungstenite::Message::Close(_)) => break,
                        Ok(_) => {}
                        Err(tungstenite::Error::Io(e)) if e.kind() == std::io::ErrorKind::WouldBlock || e.kind() == std::io::ErrorKind::TimedOut => {
                            sem_nada += 1;
                            if sem_nada > 15 {
                                break; // 15 s sem nada: tenta conectar de novo
                            }
                        }
                        Err(_) => break,
                    }
                }
                let _ = ws.close(None);
            }
            s2.desconectar_todos();
        });
        let r = json!({ "porta": srv.porta, "chave": srv.chave });
        *g = Some((origem, srv, parar));
        Ok(r)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(windows)]
#[tauri::command]
async fn parar_repasse() {
    // o repasse pode estar ligando (STUN, DNS) com a trava presa: espera fora da linha da janela
    let _ = tauri::async_runtime::spawn_blocking(|| {
        if let Some((_, srv, parar)) = REPASSE.lock().unwrap().take() {
            parar.store(true, std::sync::atomic::Ordering::SeqCst);
            srv.fechar();
        }
    })
    .await;
}

/// Quem está assistindo pelo repasse deste PC (para quem transmite contar todo mundo).
#[cfg(windows)]
#[tauri::command]
fn info_repasse() -> Value {
    // ligando agora (a trava está presa): responde vazio em vez de segurar a janela
    let Ok(g) = REPASSE.try_lock() else { return Value::Null };
    match g.as_ref() {
        Some((_, srv, _)) => json!({ "ips": srv.ips(), "porta": srv.porta, "chave": srv.chave }),
        None => Value::Null,
    }
}

/// GIF escolhido no GIPHY: baixa para mandar como anexo (só do GIPHY, até 10 MB).
#[tauri::command]
async fn baixar_gif(url: String) -> Result<Vec<u8>, String> {
    let host = url.strip_prefix("https://").and_then(|r| r.split('/').next()).unwrap_or("");
    if !(host.ends_with(".giphy.com") && host.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')) || url.len() > 600 {
        return Err("endereço não permitido".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        use std::io::Read;
        // redirecionamento só para endereço público (nada de roteador ou rede local)
        let ag = ureq::AgentBuilder::new()
            .timeout(std::time::Duration::from_secs(20))
            .user_agent("RVC/1 (gif)")
            .resolver(|end: &str| -> std::io::Result<Vec<std::net::SocketAddr>> {
                use std::net::ToSocketAddrs;
                let v: Vec<std::net::SocketAddr> = end.to_socket_addrs()?.filter(|a| previa::publico(&a.ip())).collect();
                if v.is_empty() { Err(std::io::Error::new(std::io::ErrorKind::PermissionDenied, "endereço local")) } else { Ok(v) }
            })
            .build();
        let resp = ag.get(&url).call().map_err(|e| e.to_string())?;
        let mut v = Vec::new();
        resp.into_reader().take(10 * 1024 * 1024 + 1).read_to_end(&mut v).map_err(|e| e.to_string())?;
        if v.len() > 10 * 1024 * 1024 {
            return Err("GIF grande demais".into());
        }
        Ok(v)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Prévia de um link da conversa (título, imagem, site). Roda fora da janela para não travar.
#[tauri::command]
async fn previa_link(url: String) -> Value {
    if !(url.starts_with("https://") || url.starts_with("http://")) || url.len() > 2000 {
        return Value::Null;
    }
    tauri::async_runtime::spawn_blocking(move || previa::previa(&url)).await.unwrap_or(Value::Null)
}

/// Link clicado numa conversa: só http(s), aberto no navegador padrão.
#[tauri::command]
fn abrir_url(url: String) -> Result<(), String> {
    let ok = (url.starts_with("https://") || url.starts_with("http://")) && url.len() < 2000 && !url.chars().any(|c| c.is_whitespace() || c == '"' || c.is_control());
    if !ok {
        return Err("endereço inválido".into());
    }
    #[cfg(windows)]
    return sistema::abrir_no_navegador(&url);
    #[cfg(not(windows))]
    Err("só no Windows".into())
}

// ---------------- transmissão nativa de tela ----------------

/// Jogo aberto e música do Spotify (para "Jogando" e "Ouvindo").
#[tauri::command]
async fn atividade() -> Value {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(|| json!(atividade::ler())).await.unwrap_or(Value::Null)
    }
    #[cfg(not(windows))]
    Value::Null
}

/// Capas da Steam para jogos da coleção que estão sem (pelo nome; só arquivos do PC).
#[tauri::command]
async fn capas_jogos(nomes: Vec<String>) -> Value {
    #[cfg(windows)]
    {
        let nomes: Vec<String> = nomes.into_iter().take(80).map(|n| n.chars().take(48).collect()).collect();
        tauri::async_runtime::spawn_blocking(move || json!(atividade::capas_por_nome(&nomes))).await.unwrap_or(Value::Null)
    }
    #[cfg(not(windows))]
    { let _ = nomes; Value::Null }
}

#[tauri::command]
async fn listar_fontes() -> Result<Value, String> {
    #[cfg(windows)]
    {
        let v = tauri::async_runtime::spawn_blocking(|| seletor::listar(true)).await.map_err(|e| e.to_string())?;
        Ok(json!(v))
    }
    #[cfg(not(windows))]
    Err("só no Windows".into())
}

/// Miniatura da tela/janela que está sendo transmitida (prévia para quem ainda não abriu a live).
#[tauri::command]
async fn miniatura_fonte(fonte: String) -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || seletor::miniatura(&fonte)).await.map_err(|e| e.to_string())
    }
    #[cfg(not(windows))]
    Ok(None)
}

/// Começa (ou recomeça com outras opções) a captura. Quem já está assistindo continua conectado.
#[tauri::command]
async fn iniciar_captura(estado: State<'_, Estado>, pedido: captura::Pedido) -> Result<Value, String> {
    let (ip, ip6) = { let r = estado.rede.lock().unwrap(); (r.ip, r.ip6) };
    if ip.is_none() && ip6.is_none() {
        return Err("Radmin VPN não está conectado".into());
    }
    let ip = ip.unwrap_or(Ipv4Addr::LOCALHOST);
    let tela = estado.tela.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let inicio = std::time::Instant::now();
        let mut t = tela.lock().unwrap();
        if let Some(c) = t.captura.take() {
            c.parar();
        }
        let _demora = Demora(inicio, "abrir a live");
        if t.servidor.is_none() {
            t.servidor = Some(transmissao::Servidor::iniciar(ip)?);
        }
        let srv = t.servidor.clone().unwrap();
        srv.parado.store(false, std::sync::atomic::Ordering::Relaxed);
        let s2 = srv.clone();
        let fonte = pedido.fonte.clone();
        let c = captura::iniciar(pedido, srv.pedir_chave.clone(), Box::new(move |q| s2.enviar(&q)))?;
        srv.pedir_chave.store(true, std::sync::atomic::Ordering::SeqCst);
        let info = c.info.lock().unwrap().clone();
        t.captura = Some(c);
        // trocou de tela/janela com o som ligado: o som acompanha a nova fonte
        let mudou_fonte = t.fonte.as_deref() != Some(fonte.as_str());
        t.fonte = Some(fonte.clone());
        if mudou_fonte {
            if let Some(s) = t.som.take() {
                s.parar();
                let s3 = srv.clone();
                t.som = som::iniciar(som::alvo_da_fonte(&fonte), Box::new(move |ts, pcm| s3.enviar_som(ts, pcm))).ok();
            }
        }
        Ok(json!({ "porta": srv.porta, "chave": srv.chave, "ip": ip.to_string(), "ip6": srv.ip6.map(|i| i.to_string()), "ip4": srv.mapa4.lock().unwrap().map(|m| m.to_string()), "info": info }))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Assistir uma live por UDP: devolve a porta e o código da ponte local que o visor abre (ws://127.0.0.1).
/// `perda`: só nos testes, joga fora essa % dos pacotes para ver a recuperação.
#[tauri::command]
async fn assistir_udp(app: AppHandle, estado: State<'_, Estado>, ip: String, porta: u16, chave: String, perda: Option<u32>, banda: Option<u32>) -> Result<Value, String> {
    if chave.len() != 32 || !chave.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("código da live inválido".into());
    }
    let ip: std::net::IpAddr = ip.parse().map_err(|_| "ip invalido".to_string())?;
    // Radmin (26.x) ou IPv6 da internet (Conexão > Só IPv6)
    // Radmin (26.x), IPv6 da internet ou IPv4 da internet (direto, furando o NAT)
    let local = match ip {
        std::net::IpAddr::V4(v4) if eh_radmin(&v4) => std::net::IpAddr::V4(estado.rede.lock().unwrap().ip.ok_or("Radmin VPN não está conectado")?),
        std::net::IpAddr::V4(_) if previa::publico(&ip) => std::net::IpAddr::V4(Ipv4Addr::UNSPECIFIED),
        std::net::IpAddr::V6(v6) if live_udp::ipv6_da_internet(&v6) => std::net::IpAddr::V6(std::net::Ipv6Addr::UNSPECIFIED),
        _ => return Err("so enderecos da rede Radmin ou da internet".into()),
    };
    // (em outra linha: o STUN pode levar até ~1 s, e a interface não pode esperar)
    let c2 = chave.clone();
    let (p, token, porta_udp, mapa) = tauri::async_runtime::spawn_blocking(move || live_udp::assistir(local, std::net::SocketAddr::new(ip, porta), c2, perda.unwrap_or(0).min(100), banda.unwrap_or(0)))
        .await
        .map_err(|e| e.to_string())??;
    // direto: a janela principal avisa quem transmite (pelo app) de onde vamos chamar, para ele abrir caminho no roteador dele
    if ip.is_ipv6() {
        let _ = app.emit("furar-live", json!({ "chave": chave, "ip": live_udp::meu_ipv6().map(|i| i.to_string()), "porta": porta_udp }));
    } else if previa::publico(&ip) {
        let _ = app.emit("furar-live", json!({ "chave": chave, "ip": mapa.map(|m| m.ip().to_string()), "porta": mapa.map(|m| m.port()) }));
    }
    Ok(json!({ "porta": p, "token": token }))
}

/// Só IPv6: quem vai assistir a minha live chama de [ip]:porta. Manda uns pacotes para lá (abre o caminho no roteador).
#[cfg(windows)]
#[tauri::command]
async fn furar_live(estado: State<'_, Estado>, ip: String, porta: u16) -> Result<(), String> {
    let Ok(ip) = ip.parse::<std::net::IpAddr>() else { return Ok(()) };
    // fora da linha da janela: abrir/fechar a live segura este estado por segundos
    let tela = estado.tela.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Some(srv) = tela.lock().unwrap().servidor.as_ref() {
            srv.furar(std::net::SocketAddr::new(ip, porta));
        }
    });
    Ok(())
}

/// IPv6 da internet deste PC (null: sem IPv6).
#[tauri::command]
fn meu_ipv6() -> Option<String> {
    live_udp::meu_ipv6().map(|i| i.to_string())
}

/// Registra quando abrir/fechar a live passa de 2 s (a placa de vídeo às vezes demora; ajuda a achar travamentos).
struct Demora(std::time::Instant, &'static str);
impl Drop for Demora {
    fn drop(&mut self) {
        let ms = self.0.elapsed().as_millis();
        if ms > 2000 {
            log("aviso", &format!("{} levou {:.1} s", self.1, ms as f64 / 1000.0));
        }
    }
}

#[tauri::command]
async fn parar_captura(estado: State<'_, Estado>) -> Result<(), String> {
    let tela = estado.tela.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _demora = Demora(std::time::Instant::now(), "fechar a live");
        let mut t = tela.lock().unwrap();
        if let Some(c) = t.captura.take() {
            c.parar();
        }
        if let Some(s) = t.som.take() {
            s.parar();
        }
        t.fonte = None;
        // a próxima live começa do zero (sem isso, a taxa e o corte de altura da live anterior ficavam valendo)
        captura::TAXA_KBPS.store(0, std::sync::atomic::Ordering::Relaxed);
        captura::ALTURA_LIVE.store(0, std::sync::atomic::Ordering::Relaxed);
        if let Some(s) = &t.servidor {
            s.desconectar_todos();
            s.parado.store(true, std::sync::atomic::Ordering::Relaxed);
        }
    })
    .await
    .map_err(|e| e.to_string())
}

/// Liga/desliga o som do computador na transmissão (sem o som do próprio Sala).
#[tauri::command]
async fn som_pc(estado: State<'_, Estado>, ligado: bool) -> Result<(), String> {
    let tela = estado.tela.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut t = tela.lock().unwrap();
        if let Some(s) = t.som.take() {
            s.parar();
        }
        if !ligado {
            return Ok(());
        }
        let srv = t.servidor.clone().ok_or("a transmissão não começou")?;
        let alvo = som::alvo_da_fonte(t.fonte.as_deref().unwrap_or(""));
        sistema::registrar("info", &format!("som da live: capturando {}", match alvo { som::Alvo::SoProcesso(p) => som::nome_processo(p), _ => "tudo menos o RVC".into() }));
        // fica no registro se o som capturado ficar mudo (para saber se o problema é na captura ou em quem assiste)
        let (mut com_som, mut avisou) = (std::time::Instant::now(), false);
        t.som = Some(som::iniciar(alvo, Box::new(move |ts, pcm| {
            if pcm.chunks_exact(2).any(|a| i16::from_le_bytes([a[0], a[1]]).unsigned_abs() > 64) {
                if avisou { sistema::registrar("info", "som da live: voltou a ter som"); }
                com_som = std::time::Instant::now();
                avisou = false;
            } else if !avisou && com_som.elapsed() >= Duration::from_secs(30) {
                avisou = true;
                sistema::registrar("aviso", &format!("som da live: 30 s sem som vindo de {alvo:?}"));
            }
            srv.enviar_som(ts, pcm)
        }))?);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Som da live em AAC: a interface liga quando todos da sala têm versão que toca AAC.
#[cfg(windows)]
#[tauri::command]
fn som_aac(ligado: bool) {
    aac::LIGADO.store(ligado, std::sync::atomic::Ordering::Relaxed);
}

#[tauri::command]
fn taxa_live(kbps: u32, altura: Option<u32>) {
    captura::TAXA_KBPS.store(kbps.clamp(800, 12_000), std::sync::atomic::Ordering::Relaxed);
    captura::ALTURA_LIVE.store(altura.unwrap_or(0).min(4320), std::sync::atomic::Ordering::Relaxed);
}

#[tauri::command]
fn info_captura(estado: State<Estado>) -> Value {
    // roda na linha da janela: se a live está abrindo/fechando (segura o estado por segundos), não espera
    // (antes esperava, e a janela inteira congelava ao fechar e abrir a live: registro de 13/12)
    let Ok(t) = estado.tela.try_lock() else { return json!("ocupado") };
    let Some(c) = &t.captura else { return Value::Null };
    let srv = t.servidor.as_ref();
    // perda de pacotes e ping de quem assiste por UDP (para o controle de taxa)
    let vis = srv.map(|s| s.rede()).unwrap_or_default();
    let perda = vis.iter().map(|v| v.2).fold(0.0, f64::max);
    let rtt = vis.iter().map(|v| v.3).max().unwrap_or(0);
    json!({
        "info": c.info.lock().unwrap().clone(),
        "espectadores": srv.map(|s| s.quantos()).unwrap_or(0),
        "ips": srv.map(|s| s.ips()).unwrap_or_default(),
        "descartes": srv.map(|s| s.descartes.load(std::sync::atomic::Ordering::Relaxed)).unwrap_or(0),
        "perda": perda,
        "rtt": rtt,
        "vis": vis.iter().map(|v| json!({ "ip": v.0, "udp": v.1, "perda": v.2, "rtt": v.3, "desc": v.4 })).collect::<Vec<_>>(),
    })
}

// ---------------- atualização automática ----------------
// As versões ficam num repositório público só de instaladores. Cada uma é assinada:
// o app só instala o que foi assinado com a nossa chave.

#[tauri::command]
fn versao_app(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

/// Procura atualização. Sem `versao`: a oficial mais nova. Com `versao`: aquela versão exata
/// (para receber uma experimental, voltar para uma antiga ou reinstalar a atual).
async fn buscar_versao(app: &AppHandle, versao: Option<String>) -> Result<Option<tauri_plugin_updater::Update>, String> {
    use tauri_plugin_updater::UpdaterExt;
    let mut b = app.updater_builder();
    if let Some(v) = versao {
        if v.is_empty() || v.len() > 20 || !v.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-') {
            return Err("versão inválida".into());
        }
        let url = format!("https://github.com/Fekaziroh/rvc-releases/releases/download/v{v}/latest.json");
        b = b.endpoints(vec![url.parse().map_err(|e| format!("{e}"))?]).map_err(|e| e.to_string())?;
        b = b.version_comparator(|_, _| true); // aceita qualquer número, até igual ou menor
    }
    b.build().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn verificar_atualizacao(app: AppHandle, versao: Option<String>) -> Result<Value, String> {
    let atual = app.package_info().version.to_string();
    Ok(match buscar_versao(&app, versao).await? {
        Some(u) => json!({ "atual": atual, "nova": u.version, "notas": u.body }),
        None => json!({ "atual": atual, "nova": null }),
    })
}

/// Número desta compilação (a hora em que o publicar.ps1 compilou); 0 nas compilações de teste.
#[tauri::command]
fn build_app() -> u64 {
    option_env!("RVC_BUILD").and_then(|b| b.parse().ok()).unwrap_or(0)
}

/// O número da compilação publicada desta mesma versão (a versão experimental pode ser publicada de novo com melhorias).
#[tauri::command]
async fn build_publicado(app: AppHandle) -> Result<u64, String> {
    let v = app.package_info().version.to_string();
    Ok(buscar_versao(&app, Some(v)).await?.and_then(|u| u.raw_json.get("build").and_then(|b| b.as_u64())).unwrap_or(0))
}

/// O que o latest.json de uma versão diz além do instalador: o número da compilação e se ela é obrigatória
/// (publicada com -Obrigatoria: todos instalam, mesmo com a atualização automática desligada).
#[tauri::command]
async fn info_versao(app: AppHandle, versao: String) -> Result<Value, String> {
    let u = buscar_versao(&app, Some(versao)).await?;
    let raw = u.as_ref().map(|u| &u.raw_json);
    Ok(json!({
        "build": raw.and_then(|r| r.get("build")).and_then(|b| b.as_u64()).unwrap_or(0),
        "obrigatoria": raw.and_then(|r| r.get("obrigatoria")).and_then(|b| b.as_bool()).unwrap_or(false),
    }))
}

#[tauri::command]
async fn instalar_atualizacao(app: AppHandle, versao: Option<String>) -> Result<(), String> {
    let Some(u) = buscar_versao(&app, versao).await? else {
        return Err("não há versão nova".into());
    };
    log("info", &format!("instalando a versão {}", u.version));
    // o instalador reabre o app com os mesmos argumentos; se ele tinha aberto com o Windows ("--bandeja"),
    // voltaria escondido. Esta marca diz para a próxima abertura mostrar a janela.
    let _ = std::fs::write(marca_atualizando(&app.state::<Estado>().perfil), b"1");
    u.download_and_install(|_, _| {}, || {}).await.map_err(|e| {
        log("erro", &format!("atualização falhou: {e}"));
        let _ = std::fs::remove_file(marca_atualizando(&app.state::<Estado>().perfil));
        e.to_string()
    })?;
    app.restart();
}

// ---------------- bandeja, janela e sistema ----------------

#[tauri::command]
fn bandeja_estado(estado: State<Estado>, mudo: bool, surdo: bool, status: String, chamada: Option<bool>) {
    if let Some(b) = estado.bandeja.lock().unwrap().as_ref() {
        b.atualizar(mudo, surdo, &status, chamada.unwrap_or(false));
    }
}

/// Ícone escolhido em Aparência (ou o do tema, no automático): vale para a janela, a barra de tarefas e a bandeja.
static ICONE_ATUAL: Mutex<Option<tauri::image::Image<'static>>> = Mutex::new(None);

#[tauri::command]
fn definir_icone(app: AppHandle, estado: State<Estado>, png: Vec<u8>, cor: Option<String>) {
    let Ok(img) = tauri::image::Image::from_bytes(&png) else { return };
    // a barra de tarefas e o menu Iniciar usam o ícone do atalho (mesmo id do app), não o da janela:
    // troca o ícone do atalho também (só no perfil de verdade; as cópias de teste não mexem nos atalhos)
    #[cfg(windows)]
    if estado.perfil == "principal" {
        if let Some(cor) = cor.filter(|c| c.len() <= 16 && c.bytes().all(|b| b.is_ascii_lowercase())) {
            let png2 = png.clone();
            thread::spawn(move || {
                if let Err(e) = icone_atalhos(&cor, &png2) {
                    log("aviso", &format!("ícone do atalho: {e}"));
                }
            });
        }
    }
    #[cfg(not(windows))]
    let _ = (&estado, &cor);
    if let Some(j) = app.get_webview_window("main") {
        let _ = j.set_icon(img.clone());
    }
    if let Some(t) = app.tray_by_id("rvc") {
        let _ = t.set_icon(Some(img.clone()));
    }
    *ICONE_ATUAL.lock().unwrap() = Some(img);
}

/// Mensagens não lidas: número no ícone da barra de tarefas e bolinha no ícone da bandeja.
/// A interface desenha as imagens (PNG); sem mensagens, volta tudo ao normal.
#[tauri::command]
fn avisos_mensagens(app: AppHandle, n: u32, barra: Option<Vec<u8>>, bandeja: Option<Vec<u8>>) {
    let img = |b: &Option<Vec<u8>>| b.as_ref().filter(|_| n > 0).and_then(|b| tauri::image::Image::from_bytes(b).ok());
    if let Some(j) = app.get_webview_window("main") {
        let _ = j.set_overlay_icon(img(&barra));
    }
    if let Some(t) = app.tray_by_id("rvc") {
        let ic = img(&bandeja).or_else(|| ICONE_ATUAL.lock().unwrap().clone()).or_else(|| app.default_window_icon().cloned());
        let _ = t.set_icon(ic);
        let dica = match n {
            0 => "RVC!".to_string(),
            1 => "RVC! · 1 mensagem nova".to_string(),
            n => format!("RVC! · {n} mensagens novas"),
        };
        let _ = t.set_tooltip(Some(dica));
    }
}

#[tauri::command]
fn definir_fechar(estado: State<Estado>, bandeja: bool) {
    estado.fechar_bandeja.store(bandeja, Ordering::SeqCst);
}

#[tauri::command]
fn mostrar_janela(app: AppHandle) {
    bandeja::mostrar(&app);
}

#[tauri::command]
fn notificar(app: AppHandle, estado: State<Estado>, titulo: String, texto: String) {
    use tauri_plugin_notification::NotificationExt;
    // cópias de teste não mostram aviso (o Windows mostraria como "Windows PowerShell", e atrapalha quem está usando o PC)
    if estado.perfil != "principal" {
        return;
    }
    let titulo: String = titulo.chars().take(80).collect();
    let texto: String = texto.chars().take(200).collect();
    if let Err(e) = app.notification().builder().title(titulo).body(texto).show() {
        log("aviso", &format!("notificação: {e}"));
    }
}

#[tauri::command]
fn autostart(ligar: Option<bool>) -> Result<bool, String> {
    #[cfg(windows)]
    {
        if let Some(l) = ligar {
            sistema::definir_autostart(l)?;
        }
        Ok(sistema::autostart_ligado())
    }
    #[cfg(not(windows))]
    Ok(false)
}

/// Milissegundos sem mexer no mouse e no teclado (no PC todo, não só no app).
#[tauri::command]
fn ocioso() -> u32 {
    #[cfg(windows)]
    return sistema::ocioso_ms();
    #[cfg(not(windows))]
    0
}

/// Apertar para falar: olha a tecla (ou botão do mouse) escolhida no Windows todo, com o jogo em foco.
/// Só observa (GetAsyncKeyState): não "rouba" a tecla do jogo, como faria um atalho global.
static TECLA_PTT: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
/// Atalho de ligar/desligar o apertar para falar: tecla (8 bits) + Ctrl (bit 8), Alt (bit 9), Shift (bit 10). 0 = nenhum.
static ATALHO_ALTERNAR: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
static PTT_LIGADO: OnceLock<()> = OnceLock::new();
/// Atalhos globais (mutar, ensurdecer...): tecla (8 bits) + Ctrl/Alt/Shift (bits 8 a 10), na ordem que a interface
/// manda. Funcionam com o jogo em foco, como o apertar para falar (só observam a tecla, não a tiram do jogo).
static ATALHOS: [std::sync::atomic::AtomicU32; 6] = [
    std::sync::atomic::AtomicU32::new(0), std::sync::atomic::AtomicU32::new(0), std::sync::atomic::AtomicU32::new(0),
    std::sync::atomic::AtomicU32::new(0), std::sync::atomic::AtomicU32::new(0), std::sync::atomic::AtomicU32::new(0),
];

#[tauri::command]
fn definir_atalhos(app: AppHandle, lista: Vec<u32>) {
    for (i, a) in ATALHOS.iter().enumerate() {
        let v = lista.get(i).copied().unwrap_or(0);
        let vk = v & 0xFF;
        a.store(if vk > 0 && vk < 0xFF { v & 0x7FF } else { 0 }, Ordering::Relaxed);
    }
    vigiar_teclas(app);
}

#[tauri::command]
fn definir_ptt(app: AppHandle, vk: u32) {
    TECLA_PTT.store(vk.min(0xFE), Ordering::Relaxed);
    vigiar_teclas(app);
}

#[tauri::command]
fn definir_alternar(app: AppHandle, vk: u32, mods: u32) {
    // sem Ctrl, Alt ou Shift não vale: uma letra sozinha dispararia ao digitar
    let atalho = if vk > 0 && vk < 0xFF && mods & 0b111 != 0 { vk | ((mods & 0b111) << 8) } else { 0 };
    ATALHO_ALTERNAR.store(atalho, Ordering::Relaxed);
    vigiar_teclas(app);
}

fn vigiar_teclas(app: AppHandle) {
    #[cfg(windows)]
    PTT_LIGADO.get_or_init(|| {
        thread::spawn(move || {
            use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
            let tecla = |vk: i32| unsafe { GetAsyncKeyState(vk) } as u16 & 0x8000 != 0;
            // com Ctrl/Alt/Shift: só a combinação exata (Ctrl+M não dispara com Ctrl+Shift+M);
            // sem eles (botão do mouse, F13...): vale mesmo segurando Shift para correr no jogo
            let combo = |at: u32| {
                let m = (at >> 8) & 7;
                let k = tecla((at & 0xFF) as i32);
                if m == 0 { return k; }
                k && tecla(0x11) == (m & 1 != 0) && tecla(0x12) == (m & 2 != 0) && tecla(0x10) == (m & 4 != 0)
            };
            let (mut apertado, mut atalho_antes) = (false, false);
            let mut antes = [false; 6];
            loop {
                let vk = TECLA_PTT.load(Ordering::Relaxed);
                let at = ATALHO_ALTERNAR.load(Ordering::Relaxed);
                if vk == 0 && apertado { apertado = false; let _ = app.emit("ptt", false); }
                if vk != 0 {
                    let agora = tecla(vk as i32);
                    if agora != apertado { apertado = agora; let _ = app.emit("ptt", agora); }
                }
                if at != 0 {
                    let mods_ok = (at & 0x100 == 0 || tecla(0x11)) && (at & 0x200 == 0 || tecla(0x12)) && (at & 0x400 == 0 || tecla(0x10));
                    let agora = mods_ok && tecla((at & 0xFF) as i32);
                    if agora && !atalho_antes { let _ = app.emit("ptt-alternar", ()); }
                    atalho_antes = agora;
                }
                let mut algum = false;
                for (i, a) in ATALHOS.iter().enumerate() {
                    let at = a.load(Ordering::Relaxed);
                    if at == 0 { antes[i] = false; continue; }
                    algum = true;
                    let agora = combo(at);
                    if agora && !antes[i] { let _ = app.emit("atalho", i as u32); }
                    antes[i] = agora;
                }
                // só o atalho de trocar o modo: não precisa da precisão da tecla de falar
                thread::sleep(Duration::from_millis(if vk != 0 || algum { 10 } else if at != 0 { 40 } else { 200 }));
            }
        });
    });
}

/// A interface avisa que está viva a cada poucos segundos.
#[tauri::command]
fn vivo(estado: State<Estado>) {
    estado.vivo.store(ms_desde_inicio().max(1), Ordering::Relaxed);
}

#[tauri::command]
fn registrar(nivel: String, texto: String) {
    let nivel = match nivel.as_str() {
        "erro" | "aviso" | "info" => nivel,
        _ => "info".into(),
    };
    log(&nivel, &texto);
}

/// Travamento ou sessão que não fechou direito da última vez (some depois de lido).
#[tauri::command]
fn relatorio_pendente(estado: State<Estado>) -> Value {
    std::mem::take(&mut *estado.pendente.lock().unwrap())
}

/// Texto para colar num relato de problema: versão, perfil, rede e o fim do registro.
#[tauri::command]
fn relatorio(app: AppHandle, estado: State<Estado>, extra: String) -> String {
    // só o estado da rede com a trava; o registro é lido depois (não segura a rede enquanto lê o disco)
    let radmin = {
        let r = estado.rede.lock().unwrap();
        if r.ip.is_some() { "conectado".to_string() } else { r.erro.clone().unwrap_or_else(|| "não conectado".into()) }
    };
    #[cfg(windows)]
    let linhas = sistema::ultimas_linhas(300);
    #[cfg(not(windows))]
    let linhas = String::new();
    format!(
        "RVC! {}\nperfil: {}\nRadmin: {}\n{}\n\n--- registro ---\n{}",
        app.package_info().version,
        estado.perfil,
        radmin,
        extra.chars().take(4000).collect::<String>(),
        linhas
    )
}

#[tauri::command]
fn abrir_logs() -> Result<(), String> {
    #[cfg(windows)]
    {
        let p = sistema::pasta_logs().ok_or("sem pasta de registros")?;
        return sistema::abrir_pasta(&p);
    }
    #[cfg(not(windows))]
    Err("só no Windows".into())
}

#[tauri::command]
fn abrir_link(url: String) -> Result<(), String> {
    #[cfg(windows)]
    return sistema::abrir_link(&url);
    #[cfg(not(windows))]
    Err("só no Windows".into())
}

/// Apaga o perfil (nome, foto, tema, configurações) e reabre o app na configuração inicial.
#[tauri::command]
fn apagar_dados(app: AppHandle, estado: State<Estado>) -> Result<(), String> {
    log("info", "apagando os dados do perfil");
    arquivos::esperar_fila(); // uma gravação do perfil ainda na fila recriaria o arquivo
    let p = estado.pasta.join("perfil.json");
    if p.exists() {
        std::fs::remove_file(&p).map_err(|e| e.to_string())?;
    }
    app.restart();
}

/// Abre o desinstalador do Windows e fecha o app.
#[tauri::command]
fn desinstalar(app: AppHandle) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let des = exe.parent().map(|p| p.join("uninstall.exe")).filter(|p| p.exists()).ok_or("o desinstalador só existe no app instalado")?;
    log("info", "abrindo o desinstalador");
    std::process::Command::new(des).spawn().map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}

/// Para testes: nomes das sessões de áudio do app no mixer do Windows.
#[tauri::command]
fn sessoes_audio() -> Value {
    #[cfg(windows)]
    return json!(mixer::listar());
    #[cfg(not(windows))]
    Value::Null
}

#[tauri::command]
fn carregar_perfil(estado: State<Estado>) -> Value {
    // o principal cortado (app fechado à força no meio da gravação): vale a cópia anterior, em vez de virar uma pessoa nova
    let ler = |n: &str| std::fs::read_to_string(estado.pasta.join(n)).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()).filter(|v| v.is_object());
    ler("perfil.json").or_else(|| {
        let v = ler("perfil.json.bak");
        if v.is_some() { log("aviso", "perfil.json ilegível: aberto pela cópia de segurança"); }
        v
    }).or_else(|| {
        // nenhum dos dois abre: guarda o que sobrou de lado (o perfil novo gravaria por cima) para dar para recuperar à mão
        let p = estado.pasta.join("perfil.json");
        if p.exists() {
            let guarda = estado.pasta.join(format!("perfil-ilegivel-{}.json", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)));
            let tam = std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
            let _ = std::fs::rename(&p, &guarda);
            log("erro", &format!("perfil.json ilegível ({tam} bytes) e sem cópia: guardado de lado, abrindo perfil novo"));
        }
        None
    }).unwrap_or(Value::Null)
}

/// Quando o perfil foi criado (ms): a data em que a pessoa começou a usar o app (insígnia Veterano).
#[tauri::command]
fn criado_perfil(estado: State<Estado>) -> u64 {
    let m = std::fs::metadata(&estado.pasta).ok();
    let t = m.as_ref().and_then(|m| m.created().ok()).or_else(|| m.as_ref().and_then(|m| m.modified().ok()));
    t.and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Desde quando o RVC é usado neste PC (ms): a data mais antiga entre as pastas e arquivos do app (a pasta de dados, a do
/// navegador interno, os registros, o perfil, as conversas e os anexos). A pasta do perfil sozinha não bastava: ela pode
/// ter sido criada depois (mudança de pasta numa atualização) e quem usa desde o começo ficava sem Fundador e Veterano.
#[tauri::command]
async fn primeiro_uso(app: tauri::AppHandle) -> u64 {
    // milhares de arquivos lidos: fora da linha principal, para não travar a janela
    let pasta = app.state::<Estado>().pasta.clone();
    let mut pastas = vec![pasta.clone()];
    if let Ok(b) = app.path().app_local_data_dir() {
        for n in ["", "EBWebView", "registros", "perfis"] { pastas.push(if n.is_empty() { b.clone() } else { b.join(n) }); }
    }
    for f in [app.path().app_data_dir(), app.path().app_config_dir()].into_iter().flatten() { pastas.push(f); }
    tauri::async_runtime::spawn_blocking(move || primeiro_uso_nas(&pasta, &pastas)).await.unwrap_or(0)
}
fn primeiro_uso_nas(pasta: &std::path::Path, pastas: &[std::path::PathBuf]) -> u64 {
    const MINIMO: u64 = 1_790_812_800_000; // 1/10/2026 (UTC): antes disso o RVC não existia (data errada no arquivo)
    let agora = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0);
    let mut menor = u64::MAX;
    let mut ver = |p: &std::path::Path| {
        if let Ok(m) = std::fs::metadata(p) {
            for t in [m.created().ok(), m.modified().ok()].into_iter().flatten() {
                if let Ok(d) = t.duration_since(std::time::UNIX_EPOCH) {
                    let ms = d.as_millis() as u64;
                    if ms >= MINIMO && ms <= agora && ms < menor { menor = ms; }
                }
            }
        }
    };
    for p in pastas { ver(p); }
    ver(&pasta.join("perfil.json"));
    // conversas e anexos: arquivos soltos, só o primeiro nível (com limite, para não demorar)
    for sub in ["conversas", "anexos"] {
        if let Ok(it) = std::fs::read_dir(pasta.join(sub)) {
            for e in it.flatten().take(3000) { ver(&e.path()); }
        }
    }
    if menor == u64::MAX { 0 } else { menor }
}

#[tauri::command]
fn salvar_perfil(estado: State<Estado>, dados: Value) -> Result<(), String> {
    let t = serde_json::to_string_pretty(&dados).map_err(|e| e.to_string())?;
    // o disco (com o fsync) fica na fila, fora da janela; a ordem das gravações é a da chegada
    let pasta = estado.pasta.clone();
    arquivos::na_fila(move || {
        if let Err(e) = gravar_perfil(&pasta, &t) {
            log("aviso", &format!("salvar perfil: {e}"));
        }
    });
    Ok(())
}
fn gravar_perfil(pasta: &std::path::Path, t: &str) -> Result<(), String> {
    // grava ao lado e troca de uma vez: morrer no meio deixa o arquivo antigo inteiro
    let (json, tmp, bak) = (pasta.join("perfil.json"), pasta.join("perfil.json.tmp"), pasta.join("perfil.json.bak"));
    {
        use std::io::Write;
        let mut f = std::fs::File::create(&tmp).map_err(|e| e.to_string())?;
        f.write_all(t.as_bytes()).map_err(|e| e.to_string())?;
        f.sync_all().map_err(|e| e.to_string())?; // no disco de verdade antes da troca (queda de energia não deixa arquivo vazio)
    }
    if std::fs::read_to_string(&json).ok().and_then(|x| serde_json::from_str::<Value>(&x).ok()).is_some() { let _ = std::fs::copy(&json, &bak); }
    std::fs::rename(&tmp, &json).map_err(|e| e.to_string())
}

/// Deixa a janela com cara de app e não de navegador:
/// - libera microfone e área de transferência sem perguntar (o app só mostra a própria interface);
/// - sem menu do navegador no botão direito, sem F5/Ctrl+R/Ctrl+F, sem zoom com Ctrl+roda;
/// - se o processo da página cair ou travar, registra e recarrega.
#[cfg(windows)]
/// Alt sozinho com a janela em foco liga o "modo menu" do Windows (procura um menu que não existe)
/// e a janela congela até a próxima tecla. O app não tem menu: esse comando é ignorado.
#[cfg(windows)]
fn sem_modo_menu(janela: &tauri::WebviewWindow) {
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{SC_KEYMENU, WM_SYSCOMMAND};
    unsafe extern "system" fn proc_(h: HWND, msg: u32, w: WPARAM, l: LPARAM, _id: usize, _dado: usize) -> LRESULT {
        if msg == WM_SYSCOMMAND && (w.0 & 0xFFF0) == SC_KEYMENU as usize && l.0 == 0 {
            return LRESULT(0); // Alt sozinho (sem tecla de menu): nada a fazer
        }
        DefSubclassProc(h, msg, w, l)
    }
    if let Ok(h) = janela.hwnd() {
        unsafe {
            let _ = SetWindowSubclass(HWND(h.0 as _), Some(proc_), 1, 0);
        }
    }
}

fn configurar_webview(janela: &tauri::WebviewWindow, depurando: bool) {
    #[cfg(windows)]
    sem_modo_menu(janela);
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use webview2_com::{PermissionRequestedEventHandler, ProcessFailedEventHandler};
    use windows::core::Interface;
    let app = janela.app_handle().clone();
    let _ = janela.with_webview(move |wv| unsafe {
        let Ok(core) = wv.controller().CoreWebView2() else { return };
        let handler = PermissionRequestedEventHandler::create(Box::new(|_, args| {
            if let Some(args) = args {
                let mut tipo = COREWEBVIEW2_PERMISSION_KIND::default();
                args.PermissionKind(&mut tipo)?;
                if tipo == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE || tipo == COREWEBVIEW2_PERMISSION_KIND_CAMERA || tipo == COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ {
                    args.SetState(COREWEBVIEW2_PERMISSION_STATE_ALLOW)?;
                }
            }
            Ok(())
        }));
        let mut token = 0i64;
        let _ = core.add_PermissionRequested(&handler, &mut token);

        if !depurando {
            if let Ok(cfg) = core.Settings() {
                let _ = cfg.SetAreDefaultContextMenusEnabled(false);
                let _ = cfg.SetIsZoomControlEnabled(false);
                let _ = cfg.SetIsStatusBarEnabled(false);
                if let Ok(c3) = cfg.cast::<ICoreWebView2Settings3>() {
                    let _ = c3.SetAreBrowserAcceleratorKeysEnabled(false);
                }
            }
        }

        let falhou = ProcessFailedEventHandler::create(Box::new(move |wv, args| {
            let mut tipo = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
            if let Some(a) = args {
                let _ = a.ProcessFailedKind(&mut tipo);
            }
            log("erro", &format!("processo do WebView2 falhou (tipo {})", tipo.0));
            if tipo == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
                app.restart();
            } else if tipo == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED
                || tipo == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE
            {
                if let Some(wv) = wv {
                    let _ = wv.Reload();
                }
            }
            Ok(())
        }));
        let mut t2 = 0i64;
        let _ = core.add_ProcessFailed(&falhou, &mut t2);
    });
}

/// Se a interface parar de dar sinal de vida, registra e, se não voltar, recarrega a página.
#[cfg(windows)]
fn vigiar_interface(app: AppHandle, vivo: Arc<AtomicU64>) {
    thread::spawn(move || {
        let mut avisou = false;
        loop {
            thread::sleep(Duration::from_secs(5));
            let ultimo = vivo.load(Ordering::Relaxed);
            if ultimo == 0 {
                continue; // a interface ainda não começou
            }
            let parada = ms_desde_inicio().saturating_sub(ultimo);
            if parada > 30_000 && !avisou {
                avisou = true;
                log("aviso", &format!("a interface não responde há {} s", parada / 1000));
            }
            if parada < 30_000 {
                avisou = false;
            }
            if parada > 90_000 {
                log("erro", "a interface travou; recarregando");
                vivo.store(0, Ordering::Relaxed);
                if let Some(j) = app.get_webview_window("main") {
                    let _ = j.with_webview(|wv| unsafe {
                        if let Ok(core) = wv.controller().CoreWebView2() {
                            let _ = core.Reload();
                        }
                    });
                }
            }
        }
    });
}

fn nome_perfil() -> String {
    let args: Vec<String> = std::env::args().collect();
    let bruto = args
        .iter()
        .position(|a| a == "--perfil")
        .and_then(|i| args.get(i + 1).cloned())
        .unwrap_or_else(|| "principal".into());
    let limpo: String = bruto
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .take(24)
        .collect();
    if limpo.is_empty() { "principal".into() } else { limpo }
}

/// Grava o ícone escolhido como .ico (um PNG dentro, como o Windows aceita desde o Vista) e aponta os atalhos do
/// RVC (menu Iniciar, área de trabalho e fixado na barra) para ele. Só mexe se o atalho ainda não usa esse ícone.
#[cfg(windows)]
fn icone_atalhos(cor: &str, png: &[u8]) -> Result<(), String> {
    use windows::core::{Interface, PCWSTR};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, IPersistFile, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STGM_READWRITE};
    use windows::Win32::UI::Shell::{IShellLinkW, SHChangeNotify, ShellLink, SHCNE_UPDATEITEM, SHCNF_PATHW};
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).ok_or("sem LOCALAPPDATA")?;
    let pasta = base.join("app.sala.voz").join("icones");
    std::fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;
    let ico = pasta.join(format!("rvc2-{cor}.ico")); // rvc2: o desenho novo (1.2.5); o nome muda para os atalhos trocarem
    if !ico.exists() {
        let mut v = Vec::with_capacity(22 + png.len());
        v.extend_from_slice(&[0, 0, 1, 0, 1, 0]); // cabeçalho: ícone, 1 imagem
        v.extend_from_slice(&[0, 0, 0, 0, 1, 0, 32, 0]); // 256x256, 32 bits
        v.extend_from_slice(&(png.len() as u32).to_le_bytes());
        v.extend_from_slice(&22u32.to_le_bytes());
        v.extend_from_slice(png);
        std::fs::write(&ico, v).map_err(|e| e.to_string())?;
    }
    let appdata = std::env::var_os("APPDATA").map(PathBuf::from).ok_or("sem APPDATA")?;
    let perfil_usuario = std::env::var_os("USERPROFILE").map(PathBuf::from).ok_or("sem USERPROFILE")?;
    let atalhos = [
        appdata.join(r"Microsoft\Windows\Start Menu\Programs\RVC.lnk"),
        appdata.join(r"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\RVC.lnk"),
        perfil_usuario.join(r"Desktop\RVC.lnk"),
    ];
    let largo = |p: &std::path::Path| p.as_os_str().encode_wide().chain([0]).collect::<Vec<u16>>();
    let ico_w = largo(&ico);
    let mut mudou = false;
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        for a in atalhos.iter().filter(|a| a.exists()) {
            let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).map_err(|e| e.to_string())?;
            let pf: IPersistFile = link.cast().map_err(|e| e.to_string())?;
            let caminho = largo(a);
            if pf.Load(PCWSTR(caminho.as_ptr()), STGM_READWRITE).is_err() { continue; }
            let mut atual = [0u16; 520];
            let mut idx = 0i32;
            let _ = link.GetIconLocation(&mut atual, &mut idx);
            let fim = atual.iter().position(|&c| c == 0).unwrap_or(atual.len());
            if atual[..fim] == ico_w[..ico_w.len() - 1] { continue; }
            if link.SetIconLocation(PCWSTR(ico_w.as_ptr()), 0).is_ok() && pf.Save(PCWSTR::null(), true).is_ok() {
                mudou = true;
                SHChangeNotify(SHCNE_UPDATEITEM, SHCNF_PATHW, Some(caminho.as_ptr() as *const _), None);
            }
        }
    }
    if mudou { log("info", &format!("ícone dos atalhos: {cor}")); }
    Ok(())
}

/// Até a 1.2.8 o executável era sala.exe; da 1.3.0 em diante, RVC.exe. O instalador cria os atalhos novos, mas o
/// fixado na barra de tarefas (e os que a pessoa fez à mão) continuavam no sala.exe, que ficava na pasta com a versão
/// velha. Aqui: todo atalho que aponta para o sala.exe desta pasta passa a apontar para o RVC.exe, e o sala.exe é apagado.
#[cfg(all(windows, not(debug_assertions)))]
fn migrar_sala_exe() -> Result<(), String> {
    use windows::core::{Interface, PCWSTR};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, IPersistFile, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STGM_READWRITE};
    use windows::Win32::UI::Shell::{IShellLinkW, SHChangeNotify, ShellLink, SHCNE_UPDATEITEM, SHCNF_PATHW};
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let Some(pasta) = exe.parent() else { return Ok(()) };
    let velho = pasta.join("sala.exe");
    // só no app instalado (a pasta do instalador tem o desinstalador) e só se o atual não for o próprio sala.exe
    if !velho.exists() || !pasta.join("uninstall.exe").exists() || exe.file_name().map(|n| n.eq_ignore_ascii_case("sala.exe")).unwrap_or(true) {
        return Ok(());
    }
    let largo = |p: &std::path::Path| p.as_os_str().encode_wide().chain([0]).collect::<Vec<u16>>();
    let mesmo = |a: &std::path::Path, b: &std::path::Path| a.to_string_lossy().eq_ignore_ascii_case(&b.to_string_lossy());
    let mut pastas = Vec::new();
    if let Some(a) = std::env::var_os("APPDATA").map(PathBuf::from) {
        pastas.push(a.join(r"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"));
        pastas.push(a.join(r"Microsoft\Internet Explorer\Quick Launch"));
        pastas.push(a.join(r"Microsoft\Windows\Start Menu\Programs"));
        pastas.push(a.join(r"Microsoft\Windows\Start Menu\Programs\Startup"));
    }
    if let Some(u) = std::env::var_os("USERPROFILE").map(PathBuf::from) {
        pastas.push(u.join("Desktop"));
    }
    let exe_w = largo(&exe);
    let mut trocados = 0;
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        for p in pastas {
            let Ok(itens) = std::fs::read_dir(&p) else { continue };
            for item in itens.flatten() {
                let a = item.path();
                if !a.extension().map(|x| x.eq_ignore_ascii_case("lnk")).unwrap_or(false) { continue; }
                let Ok(link) = CoCreateInstance::<_, IShellLinkW>(&ShellLink, None, CLSCTX_INPROC_SERVER) else { continue };
                let Ok(pf) = link.cast::<IPersistFile>() else { continue };
                let caminho = largo(&a);
                if pf.Load(PCWSTR(caminho.as_ptr()), STGM_READWRITE).is_err() { continue; }
                let mut alvo = [0u16; 520];
                if link.GetPath(&mut alvo, std::ptr::null_mut(), 0).is_err() { continue; }
                let fim = alvo.iter().position(|&c| c == 0).unwrap_or(alvo.len());
                if !mesmo(std::path::Path::new(&String::from_utf16_lossy(&alvo[..fim])), &velho) { continue; }
                if link.SetPath(PCWSTR(exe_w.as_ptr())).is_ok() && pf.Save(PCWSTR::null(), true).is_ok() {
                    trocados += 1;
                    SHChangeNotify(SHCNE_UPDATEITEM, SHCNF_PATHW, Some(caminho.as_ptr() as *const _), None);
                }
            }
        }
    }
    let apagou = std::fs::remove_file(&velho).is_ok(); // aberto agora (pelo atalho velho)? fica para a próxima abertura
    log("info", &format!("sala.exe antigo: {trocados} atalho(s) passam a abrir o RVC.exe; {}", if apagou { "sala.exe apagado" } else { "sala.exe em uso, apago depois" }));
    Ok(())
}

/// Arquivo que marca "acabei de atualizar" (fica na pasta de dados do app, por perfil).
fn marca_atualizando(perfil: &str) -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    base.join("app.sala.voz").join(format!("atualizando-{perfil}"))
}

/// Trava de navegação: as janelas só abrem as páginas do próprio app (links de fora vão para o navegador pelo abrir_url).
fn so_do_app(url: &tauri::Url) -> bool {
    matches!(url.host_str(), Some("tauri.localhost") | Some("anexo.localhost")) || matches!(url.scheme(), "tauri" | "about" | "blob" | "data")
}

fn main() {
    let perfil = nome_perfil();
    // o Windows identifica os avisos e o ícone da barra de tarefas pelo mesmo id do atalho criado pelo instalador
    #[cfg(windows)]
    unsafe {
        let _ = windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID(windows::core::w!("app.sala.voz"));
    }
    // aberto pelo Windows ao ligar o PC: começa escondido na bandeja
    // depois de uma atualização, abre com a janela à vista mesmo se veio com "--bandeja"
    // A marca vale por 3 minutos e só é apagada depois que esta cópia passa da checagem de "já tem um aberto":
    // o instalador pode abrir o app mais de uma vez, e a primeira (que sai) não pode gastar a marca da segunda.
    let marca = marca_atualizando(&perfil);
    let atualizou = std::fs::metadata(&marca)
        .and_then(|m| m.modified())
        .map(|t| t.elapsed().map(|d| d.as_secs() < 180).unwrap_or(true))
        .unwrap_or(false);
    let na_bandeja = std::env::args().any(|a| a == "--bandeja") && !atualizou;
    // já tem um RVC! aberto com este perfil: traz ele para a frente e sai
    #[cfg(windows)]
    if !sistema::instancia_unica(&perfil, !na_bandeja, || {
        if let Some(app) = APP.get() {
            bandeja::mostrar(app);
        }
    }) {
        return;
    }
    let _ = std::fs::remove_file(&marca);
    let rede = Arc::new(Mutex::new(Rede::default()));
    let rede_saida = rede.clone();
    let perfil_saida = perfil.clone();
    let fechar_bandeja = Arc::new(AtomicBool::new(true));
    let fechar2 = fechar_bandeja.clone();

    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        // anexos das conversas, servidos para a interface em http://anexo.localhost/<nome>
        // fora da thread da janela: um anexo grande (vídeo, GIF pesado) lido inteiro travava o app enquanto lia
        .register_asynchronous_uri_scheme_protocol("anexo", |_ctx, req, resp| {
            tauri::async_runtime::spawn_blocking(move || resp.respond(arquivos::responder(&req)));
        })
        .setup(move |app| {
            let _ = APP.set(app.handle().clone());
            let base = app.path().app_local_data_dir()?;
            let pasta = base.join("perfis").join(&perfil);
            std::fs::create_dir_all(&pasta)?;
            arquivos::iniciar(&pasta);
            #[cfg(windows)]
            let (travou, fechou_mal) = sistema::iniciar_log(&base.join("registros"), &perfil);
            #[cfg(not(windows))]
            let (travou, fechou_mal): (Option<String>, bool) = (None, false);
            // o executável passou de sala.exe para RVC.exe (1.3.0): "abrir com o Windows" aponta para o nome atual.
            // Só no app instalado: as cópias de teste não podem mexer nessa chave, que é do usuário.
            #[cfg(all(windows, not(debug_assertions)))]
            if sistema::autostart_ligado() {
                let _ = sistema::definir_autostart(true);
            }
            // e o sala.exe antigo (1.2.8) ficava na pasta, com o atalho fixado na barra de tarefas apontando para ele:
            // no dia seguinte a pessoa abria pelo atalho e "voltava" para a 1.2.8. Atalhos passam a abrir o RVC.exe e ele sai.
            #[cfg(all(windows, not(debug_assertions)))]
            if perfil == "principal" {
                thread::spawn(|| {
                    if let Err(e) = migrar_sala_exe() {
                        log("aviso", &format!("sala.exe antigo: {e}"));
                    }
                });
            }
            let vivo = Arc::new(AtomicU64::new(0));
            app.manage(Estado {
                rede: rede.clone(),
                pasta: pasta.clone(),
                perfil: perfil.clone(),
                tela: Default::default(),
                fechar_bandeja: fechar_bandeja.clone(),
                bandeja: Mutex::new(None),
                vivo: vivo.clone(),
                pendente: Mutex::new(if travou.is_some() || fechou_mal { json!({ "travou": travou, "fechouMal": fechou_mal }) } else { Value::Null }),
            });

            let titulo = if perfil == "principal" { "RVC!".to_string() } else { format!("RVC! ({perfil})") };
            // sem os "freios" de segundo plano: na bandeja o app continua recebendo chamadas e anunciando presença
            // (só mudam na compilação de teste)
            #[allow(unused_mut)]
            // msSmartScreenProtection desligado: a janela só abre o próprio app (navegação para fora é bloqueada e os links
            // vão para o navegador, que tem o SmartScreen dele); ligado, o WebView2 mandaria à Microsoft cada endereço carregado.
            let mut args = String::from(
                "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required \
                 --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows",
            );
            #[allow(unused_mut)]
            let mut depurando = false;
            // So em compilacao de teste: permite inspecionar a janela pela porta local.
            #[cfg(debug_assertions)]
            if let Ok(p) = std::env::var("SALA_DEPURAR") {
                if let Ok(p) = p.parse::<u16>() {
                    args.push_str(&format!(" --remote-debugging-port={p} --remote-allow-origins=*"));
                    depurando = true;
                }
            }
            #[cfg(debug_assertions)]
            if let Ok(extra) = std::env::var("SALA_ARGS") {
                args.push(' ');
                args.push_str(&extra);
            }
            let _ = JANELA_CFG.set((pasta.join("webview"), args.clone()));
            #[allow(unused_mut)]
            let mut construtor = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .on_navigation(so_do_app)
                .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
                .title(titulo)
                .inner_size(1180.0, 760.0)
                .min_inner_size(860.0, 560.0)
                .decorations(false) // a barra de título é a do app (layout.js); a sombra e os cantos do Windows continuam
                .visible(!na_bandeja)
                .data_directory(pasta.join("webview"))
                .additional_browser_args(&args);
            // So em compilacao de teste: SALA_POS="x,y" abre a copia ja nesse lugar (o outro monitor) e sem pegar o foco.
            #[cfg(debug_assertions)]
            if let Some((x, y)) = std::env::var("SALA_POS").ok().and_then(|p| { let (x, y) = p.split_once(',')?; Some((x.trim().parse::<f64>().ok()?, y.trim().parse::<f64>().ok()?)) }) {
                construtor = construtor.position(x, y).focused(false);
            }
            construtor.build()?;
            #[cfg(windows)]
            if let Some(j) = app.get_webview_window("main") {
                configurar_webview(&j, depurando);
            }
            if atualizou {
                log("info", "aberto depois de atualizar: janela à vista");
                if let Some(j) = app.get_webview_window("main") {
                    let _ = j.show();
                    let _ = j.unminimize();
                    let _ = j.set_focus();
                }
            }
            match bandeja::criar(app.handle()) {
                Ok(b) => *app.state::<Estado>().bandeja.lock().unwrap() = Some(b),
                Err(e) => log("erro", &format!("bandeja: {e}")),
            }

            #[cfg(windows)]
            mixer::vigiar(); // no mixer de volume, aparece "RVC!" e não "Microsoft Edge WebView2"
            #[cfg(windows)]
            vigiar_interface(app.handle().clone(), vivo);
            let handle = app.handle().clone();
            let rede2 = rede.clone();
            let perfil2 = perfil.clone();
            thread::spawn(move || vigiar_rede(handle, rede2, perfil2));
            Ok(())
        })
        .on_window_event(move |janela, ev| {
            // janela destacada fechou: a live volta para a janela principal
            if janela.label().starts_with("visor-") {
                if let tauri::WindowEvent::Destroyed = ev {
                    let _ = janela.app_handle().emit_to("main", "visor-fechou", janela.label());
                }
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = ev {
                if fechar2.load(Ordering::SeqCst) {
                    api.prevent_close();
                    let _ = janela.hide();
                    let _ = janela.emit("janela", "bandeja");
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            atividade,
            build_app,
            build_publicado,
            info_versao,
            capas_jogos,
            definir_rede_virtual, tailscale_estado, abrir_ip_publico, fechar_ip_publico, injetar_controle, soltar_controle, controle_vigem, controle_pads, controle_pad,
            definir_ptt, definir_alternar, definir_atalhos,
            avisos_mensagens,
            mostrar_aviso,
            aviso_dados,
            aviso_clicado,
            baixar_gif,
            repassar_live,
            parar_repasse,
            som_aac,
            furar_live,
            meu_ipv6,
            info_repasse,
            aviso_acao,
            aviso_esconder,
            tremer_janela,
            piscar_barra,
            definir_icone,
            previa_link,
            clima_cidade,
            clima_agora,
            abrir_visor,
            assistir_udp,
            anexo_gravar,
            anexo_baixar,
            anexo_tem,
            anexo_abrir,
            anexo_salvar,
            conversa_ler,
            foto_guardar,
            fotos_limite,
            foto_ler,
            jogos_guardar,
            jogos_ler,
            conversa_gravar,
            conversa_apagar,
            armazenamento_uso,
            armazenamento_apagar_anexos,
            armazenamento_lista,
            armazenamento_apagar,
            perfis_guardados,
            perfil_guardado_apagar,
            abrir_url,
            rede_info,
            anunciar,
            definir_amigos,
            enviar_sinal,
            carregar_perfil,
            listar_fontes, miniatura_fonte,
            iniciar_captura,
            parar_captura,
            info_captura,
            taxa_live,
            som_pc,
            sessoes_audio,
            versao_app,
            verificar_atualizacao,
            criado_perfil,
            primeiro_uso,
            instalar_atualizacao,
            bandeja_estado,
            definir_fechar,
            mostrar_janela,
            notificar,
            autostart,
            ocioso,
            vivo,
            registrar,
            relatorio_pendente,
            relatorio,
            abrir_logs,
            abrir_link,
            apagar_dados,
            desinstalar,
            salvar_perfil
        ])
        .build(tauri::generate_context!())
        .expect("erro ao iniciar o app")
        .run(move |_app, ev| {
            if let tauri::RunEvent::Exit = ev {
                #[cfg(windows)]
                sistema::fechar_log(&perfil_saida);
                // Avisa a rede que saimos, para sumirmos da lista na hora.
                let mut r = rede_saida.lock().unwrap();
                if let Some(a) = r.anuncio.as_mut() {
                    a["saiu"] = json!(true);
                }
                enviar_anuncio(&r);
            }
        });
}
