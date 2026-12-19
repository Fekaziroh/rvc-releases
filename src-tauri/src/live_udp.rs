//! Live por UDP: o mesmo conteúdo do WebSocket (quadros de vídeo e de som), cortado em pacotes numerados.
//!
//! Por que: pelo TCP, um pacote perdido segura tudo o que vem atrás até ser reenviado (a "travadinha"),
//! e o reenvio do TCP demora cada vez mais. Aqui quem assiste pede de volta só o que perdeu (NACK),
//! o som não espera o vídeo, e um quadro que não chega a tempo vira um pedido de quadro-chave em vez de travar.
//!
//! Quem assiste: este receptor recebe pela rede Radmin, remonta os quadros e entrega ao visor
//! por um WebSocket local (127.0.0.1), no mesmo formato de sempre. O visor quase não muda.
//!
//! Pacote: 'R', versão, tipo, marcas, corpo.
//!   quem transmite -> quem assiste: DADO (seq u32, quadro u32, parte u16, partes u16, pedaço), PONG, FIM
//!   quem assiste -> quem transmite: OLA (prova do código + sal), NACK (seqs), PLI (pede quadro-chave), PING, TCHAU
//!
//! Cifra (versão 2): o código da live nunca passa aberto. O OLA leva um resumo dele e um sal novo de quem assiste;
//! a chave AES-GCM de cada espectador sai do código + sal. O pedaço do DADO vai cifrado, com o cabeçalho autenticado.

use std::collections::{BTreeMap, HashMap};
use std::io::ErrorKind;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, SocketAddrV4, TcpListener, ToSocketAddrs, UdpSocket};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::mpsc::{sync_channel, RecvTimeoutError, SyncSender};
use std::sync::{Arc, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

use ring::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_128_GCM};
use ring::hkdf;
use ring::rand::SecureRandom;

pub const VERSAO: u8 = 2;
pub const T_DADO: u8 = 1;
pub const T_PONG: u8 = 2;
pub const T_FIM: u8 = 3;
pub const T_OLA: u8 = 10;
pub const T_NACK: u8 = 11;
pub const T_PLI: u8 = 12;
pub const T_PING: u8 = 13;
pub const T_TCHAU: u8 = 14;
/// marcas do DADO
pub const M_SOM: u8 = 1;
pub const M_CHAVE: u8 = 2;
/// Pedaço de quadro por pacote. A placa do Radmin tem MTU 1392: 1200 + 16 + 28 (IP/UDP) cabe com folga.
pub const MAXP: usize = 1200;
const CAB: usize = 4;

/// Abre um socket UDP com buffers grandes (um quadro-chave chega em rajada de centenas de pacotes).
pub fn socket_udp(end: SocketAddr) -> std::io::Result<UdpSocket> {
    use socket2::{Domain, Protocol, Socket, Type};
    let s = Socket::new(Domain::for_address(end), Type::DGRAM, Some(Protocol::UDP))?;
    if end.is_ipv6() {
        s.set_only_v6(true)?;
    }
    let _ = s.set_recv_buffer_size(4 << 20);
    let _ = s.set_send_buffer_size(4 << 20);
    s.bind(&end.into())?;
    Ok(s.into())
}

pub fn montar(tipo: u8, marcas: u8, corpo: &[u8]) -> Vec<u8> {
    let mut p = Vec::with_capacity(CAB + corpo.len());
    p.extend_from_slice(&[b'R', VERSAO, tipo, marcas]);
    p.extend_from_slice(corpo);
    p
}

/// (tipo, marcas, corpo) de um pacote nosso; None para qualquer outra coisa.
pub fn ler(p: &[u8]) -> Option<(u8, u8, &[u8])> {
    if p.len() < CAB || p[0] != b'R' || p[1] != VERSAO {
        return None;
    }
    Some((p[2], p[3], &p[CAB..]))
}

/// Resumo do código da live (vai no OLA no lugar do código).
pub fn prova(chave: &str) -> [u8; 16] {
    let d = ring::digest::digest(&ring::digest::SHA256, format!("rvc-live-ola:{chave}").as_bytes());
    d.as_ref()[..16].try_into().unwrap()
}
/// Chave AES-GCM de um espectador: código da live + o sal que ele mandou no OLA.
pub fn chave_cifra(chave: &str, sal: &[u8]) -> LessSafeKey {
    let prk = hkdf::Salt::new(hkdf::HKDF_SHA256, sal).extract(chave.as_bytes());
    LessSafeKey::new(UnboundKey::from(prk.expand(&[b"rvc-live-v2"], &AES_128_GCM).unwrap()))
}
/// OLA de quem assiste: prova (16) + sal (16).
pub fn ola(chave: &str, sal: &[u8; 16]) -> Vec<u8> {
    montar(T_OLA, 0, &[prova(chave).as_slice(), sal].concat())
}
fn nonce(seq: u32) -> Nonce {
    let mut n = [0u8; 12];
    n[8..].copy_from_slice(&seq.to_le_bytes());
    Nonce::assume_unique_for_key(n)
}
/// Abre um DADO cifrado no lugar; devolve o tamanho do pacote aberto (None: não confere).
pub fn abrir(k: &LessSafeKey, p: &mut [u8]) -> Option<usize> {
    if p.len() < CAB + 12 + 16 {
        return None;
    }
    let (cab, resto) = p.split_at_mut(CAB + 12);
    let seq = u32_em(cab, CAB);
    Some(CAB + 12 + k.open_in_place(nonce(seq), Aad::from(&cab[..]), resto).ok()?.len())
}

pub fn dado(seq: u32, quadro: u32, parte: u16, partes: u16, marcas: u8, pedaco: &[u8], k: &LessSafeKey) -> Vec<u8> {
    let mut p = Vec::with_capacity(CAB + 12 + pedaco.len() + 16);
    p.extend_from_slice(&[b'R', VERSAO, T_DADO, marcas]);
    p.extend_from_slice(&seq.to_le_bytes());
    p.extend_from_slice(&quadro.to_le_bytes());
    p.extend_from_slice(&parte.to_le_bytes());
    p.extend_from_slice(&partes.to_le_bytes());
    let mut c = pedaco.to_vec();
    k.seal_in_place_append_tag(nonce(seq), Aad::from(&p[..]), &mut c).expect("cifra");
    p.extend_from_slice(&c);
    p
}

fn u32_em(b: &[u8], i: usize) -> u32 {
    u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]])
}
fn u16_em(b: &[u8], i: usize) -> u16 {
    u16::from_le_bytes([b[i], b[i + 1]])
}

/// Milissegundos desde que o app abriu (para "visto por último").
pub fn agora_ms() -> u64 {
    static INICIO: OnceLock<Instant> = OnceLock::new();
    INICIO.get_or_init(Instant::now).elapsed().as_millis() as u64
}

/// O que quem transmite sabe de cada espectador por UDP (atualizado pelos PINGs dele).
#[derive(Default)]
pub struct EstadoUdp {
    pub visto_ms: AtomicU64,
    pub rtt_ms: AtomicU32,
    pub recebidos: AtomicU32,
    pub perdidos: AtomicU32,
    /// valores na última leitura da perda (para calcular a perda do último segundo)
    pub lidos: std::sync::Mutex<(u32, u32)>,
}
impl EstadoUdp {
    pub fn tocar(&self) {
        self.visto_ms.store(agora_ms(), Ordering::Relaxed);
    }
    /// Perda (0 a 1) desde a última leitura.
    pub fn perda(&self) -> f64 {
        let (r, p) = (self.recebidos.load(Ordering::Relaxed), self.perdidos.load(Ordering::Relaxed));
        let mut l = self.lidos.lock().unwrap();
        let (dr, dp) = (r.wrapping_sub(l.0), p.wrapping_sub(l.1));
        *l = (r, p);
        if dr + dp < 20 {
            return 0.0;
        }
        dp as f64 / (dr + dp) as f64
    }
}

/// Ritmo de envio: o vídeo sai espalhado, sem rajada que entupa o roteador de quem transmite.
/// Folga de 2,5x a taxa do vídeo, para um quadro-chave não demorar a chegar. O mínimo de 12 Mbps é dividido entre
/// quem assiste (antes era 12 Mbps para cada um: com 5 pessoas, rajadas de 60 Mbps no roteador e o ping ia a 300 ms).
/// O máximo que sai de uma vez: 5 pacotes. Era 24 KB (20 pacotes juntos no começo de cada quadro),
/// e no Wi-Fi isso virava rajadas de perda de 25% a 38% (teste de 18/11).
/// Se o Windows esticar as pausas (janela escondida: até 15 ms), a rajada cresce o tanto que a pausa durou,
/// para o ritmo não ficar abaixo da taxa do vídeo.
const RAJADA: f64 = 6_000.0;
/// Quantos espectadores este PC está atendendo por UDP agora.
pub static ENVIANDO: AtomicU32 = AtomicU32::new(0);
pub struct Balde {
    fichas: f64,
    ultimo: Instant,
    /// quanto as pausas duram de verdade (média), em segundos
    pausa: f64,
}
impl Balde {
    pub fn novo() -> Balde {
        Balde { fichas: RAJADA, ultimo: Instant::now(), pausa: 0.001 }
    }
    fn teto(&self, taxa: f64) -> f64 {
        f64::max(RAJADA, taxa * self.pausa * 1.5)
    }
    fn taxa() -> f64 {
        let kbps = crate::captura::TAXA_KBPS.load(Ordering::Relaxed) as f64;
        if kbps == 0.0 {
            return 12e6 / 8.0; // repasse (este PC não está transmitindo): não sabe a taxa
        }
        let n = ENVIANDO.load(Ordering::Relaxed).max(1) as f64;
        f64::max(kbps * 1000.0 * 2.5, 12e6 / n) / 8.0
    }
    fn encher(&mut self, taxa: f64) {
        let agora = Instant::now();
        self.fichas = f64::min(self.fichas + agora.duration_since(self.ultimo).as_secs_f64() * taxa, self.teto(taxa));
        self.ultimo = agora;
    }
    /// Cabe agora, sem esperar?
    pub fn cabe(&mut self, n: usize) -> bool {
        self.encher(Self::taxa());
        self.fichas >= n as f64
    }
    /// Dorme até caber (uma vez só: no Windows, com a janela escondida, cada pausa pode durar 15 ms).
    pub fn dormir(&mut self, n: usize) {
        let taxa = Self::taxa();
        self.encher(taxa);
        if self.fichas < n as f64 {
            let antes = Instant::now();
            thread::sleep(Duration::from_secs_f64((n as f64 - self.fichas) / taxa));
            self.pausa = self.pausa * 0.9 + antes.elapsed().as_secs_f64().min(0.05) * 0.1;
        }
    }
    /// Som e reenvio: não esperam (são pouco e não podem atrasar), só descontam.
    pub fn gastar(&mut self, n: usize) {
        self.encher(Self::taxa());
        self.fichas -= n as f64;
    }
}

/// IPv6 da internet deste PC (o que o Windows usa para sair), para a live sem o Radmin. None: sem IPv6.
/// Não manda nada: o connect de UDP só escolhe a rota.
pub fn meu_ipv6() -> Option<Ipv6Addr> {
    let s = UdpSocket::bind((Ipv6Addr::UNSPECIFIED, 0)).ok()?;
    s.connect((Ipv6Addr::new(0x2001, 0x4860, 0x4860, 0, 0, 0, 0, 0x8888), 53)).ok()?;
    match s.local_addr().ok()?.ip() {
        IpAddr::V6(ip) if ipv6_da_internet(&ip) => Some(ip),
        _ => None,
    }
}

// ------------------------------------------------------------ STUN (IPv4 direto, sem o Radmin)
// Pergunta a um servidor STUN público por qual IP:porta da internet o socket aparece. Os dois lados trocam esse
// endereço (pelo app) e mandam pacotes um para o outro: o roteador de cada um passa a deixar entrar (furar o NAT).
// O STUN só fica sabendo o IP; a live não passa por ele.
const STUN: &str = "stun.l.google.com:19302";
const MAGIA: [u8; 4] = [0x21, 0x12, 0xa4, 0x42];

pub fn servidor_stun() -> Option<SocketAddr> {
    STUN.to_socket_addrs().ok()?.find(|a| a.is_ipv4())
}
pub fn pedido_stun() -> Vec<u8> {
    let mut p = vec![0, 1, 0, 0];
    p.extend_from_slice(&MAGIA);
    let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(7);
    p.extend_from_slice(&t.to_le_bytes()[..12]);
    p
}
/// É resposta de STUN? (nossos pacotes começam com "R"; o STUN tem os 2 primeiros bits zerados e a "mágica")
pub fn eh_stun(p: &[u8]) -> bool {
    p.len() >= 20 && p[0] & 0xc0 == 0 && p[4..8] == MAGIA
}
/// Lê o endereço da resposta (XOR-MAPPED-ADDRESS; MAPPED-ADDRESS nos servidores antigos).
pub fn ler_stun(p: &[u8]) -> Option<SocketAddrV4> {
    if !eh_stun(p) || p[0..2] != [1, 1] {
        return None;
    }
    let mut i = 20;
    while i + 4 <= p.len() {
        let tipo = u16::from_be_bytes([p[i], p[i + 1]]);
        let n = u16::from_be_bytes([p[i + 2], p[i + 3]]) as usize;
        let v = p.get(i + 4..i + 4 + n)?;
        if (tipo == 0x0020 || tipo == 0x0001) && n >= 8 && v[1] == 1 {
            let x = tipo == 0x0020;
            let porta = u16::from_be_bytes([v[2], v[3]]) ^ if x { 0x2112 } else { 0 };
            let ip: [u8; 4] = std::array::from_fn(|k| v[4 + k] ^ if x { MAGIA[k] } else { 0 });
            return Some(SocketAddrV4::new(Ipv4Addr::from(ip), porta));
        }
        i += 4 + n.div_ceil(4) * 4;
    }
    None
}
/// Endereço da internet deste socket (pergunta ao STUN; espera até ~1 s). Só antes de o socket ter outro leitor.
pub fn mapeado(sock: &UdpSocket) -> Option<SocketAddrV4> {
    let srv = servidor_stun()?;
    let antes = sock.read_timeout().ok().flatten();
    let _ = sock.set_read_timeout(Some(Duration::from_millis(330)));
    let mut buf = [0u8; 512];
    let mut achou = None;
    'fora: for _ in 0..3 {
        let _ = sock.send_to(&pedido_stun(), srv);
        while let Ok((n, de)) = sock.recv_from(&mut buf) {
            if de == srv {
                if let Some(a) = ler_stun(&buf[..n]) {
                    achou = Some(a);
                    break 'fora;
                }
            }
        }
    }
    let _ = sock.set_read_timeout(antes);
    achou.filter(|a| crate::previa::publico(&IpAddr::V4(*a.ip())))
}

#[cfg(test)]
mod teste_cifra {
    use super::*;
    #[test]
    fn ida_e_volta() {
        let k = chave_cifra("abc", &[7; 16]);
        let mut p = dado(5, 1, 0, 1, 0, b"quadro", &k);
        let n = abrir(&k, &mut p).unwrap();
        assert_eq!(&ler(&p[..n]).unwrap().2[12..], b"quadro");
        let mut q = dado(5, 1, 0, 1, 0, b"quadro", &k);
        q[6] ^= 1; // mexeram no cabeçalho
        assert!(abrir(&k, &mut q).is_none());
        assert!(abrir(&chave_cifra("abc", &[8; 16]), &mut dado(5, 1, 0, 1, 0, b"x", &k)).is_none());
        assert_eq!(ola("abc", &[1; 16]).len(), 4 + 32);
    }
    /// Quadro-chave HEVC (byte 1 = 3) de quem não marcava a chave: aparece assim mesmo (antes a live ficava preta).
    #[test]
    fn chave_hevc_sem_marca_aparece() {
        let (tx, rx) = std::sync::mpsc::sync_channel(8);
        let mut r = Recepcao::nova();
        let agora = Instant::now();
        for (i, q) in [[1u8, 2], [1, 3], [1, 2]].iter().enumerate() {
            let mut corpo = Vec::new();
            corpo.extend_from_slice(&(i as u32).to_le_bytes());
            corpo.extend_from_slice(&(i as u32).to_le_bytes());
            corpo.extend_from_slice(&0u16.to_le_bytes());
            corpo.extend_from_slice(&1u16.to_le_bytes());
            corpo.extend_from_slice(q);
            r.dado(0, &corpo, agora, &tx);
            r.entregar(agora, &tx);
        }
        assert_eq!(rx.try_recv().unwrap(), vec![1, 3]);
        assert_eq!(rx.try_recv().unwrap(), vec![1, 2]);
        assert!(rx.try_recv().is_err());
    }
}

#[cfg(test)]
mod teste_stun {
    #[test]
    fn le_resposta() {
        // resposta de verdade: 187.183.10.20:50000 (XOR com a mágica)
        let mut p = vec![1, 1, 0, 12, 0x21, 0x12, 0xa4, 0x42];
        p.extend_from_slice(&[0; 12]);
        p.extend_from_slice(&[0, 0x20, 0, 8, 0, 1]);
        p.extend_from_slice(&(50000u16 ^ 0x2112).to_be_bytes());
        p.extend_from_slice(&[187 ^ 0x21, 183 ^ 0x12, 10 ^ 0xa4, 20 ^ 0x42]);
        assert_eq!(super::ler_stun(&p), Some("187.183.10.20:50000".parse().unwrap()));
        assert!(super::ler_stun(&p[..20]).is_none());
    }
}

/// Endereço IPv6 global (2000::/3): nem local, nem do Radmin (fdfd::), nem Teredo (2001::/32).
pub fn ipv6_da_internet(ip: &Ipv6Addr) -> bool {
    let s = ip.segments();
    (s[0] & 0xe000) == 0x2000 && s[0..2] != [0x2001, 0]
}

#[cfg(test)]
mod teste_ipv6 {
    #[test]
    fn so_global() {
        let ok = |t: &str| super::ipv6_da_internet(&t.parse().unwrap());
        assert!(ok("2804:14c:1::1") && ok("2001:db8::1"));
        assert!(!ok("fdfd::1ad0:1") && !ok("fe80::1") && !ok("::1") && !ok("2001:0:1::1"));
    }
}

// ============================================================ quem assiste

/// Começa a assistir uma live por UDP. Devolve a porta e o código do WebSocket local que o visor abre.
/// `perda_teste` (só nos testes): joga fora essa % dos pacotes que chegam, para ver a recuperação.
/// `banda_teste` (só nos testes, kbps): joga fora o que passar dessa taxa, como uma internet congestionada.
/// Devolve também a porta UDP local e, no IPv4 direto, o endereço da internet dela (para quem transmite furar o NAT).
pub fn assistir(local: IpAddr, destino: SocketAddr, chave: String, perda_teste: u32, banda_teste: u32) -> Result<(u16, String, u16, Option<SocketAddrV4>), String> {
    let ouvinte = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).map_err(|e| e.to_string())?;
    let porta = ouvinte.local_addr().map_err(|e| e.to_string())?.port();
    let token = crate::arquivos::id_novo();
    let sock = socket_udp(SocketAddr::new(local, 0)).map_err(|e| e.to_string())?;
    let porta_udp = sock.local_addr().map_err(|e| e.to_string())?.port();
    let mapa = if destino.is_ipv4() && crate::previa::publico(&destino.ip()) {
        let t = Instant::now();
        let m = mapeado(&sock);
        crate::sistema::registrar("info", &format!("live direta por IPv4: STUN {} em {} ms", if m.is_some() { "respondeu" } else { "não respondeu" }, t.elapsed().as_millis()));
        m
    } else {
        None
    };
    let caminho = format!("/{token}");
    thread::spawn(move || {
        // espera o visor conectar (até 10 s)
        let _ = ouvinte.set_nonblocking(true);
        let fim = Instant::now() + Duration::from_secs(10);
        let c = loop {
            match ouvinte.accept() {
                Ok((c, _)) => break Some(c),
                Err(e) if e.kind() == ErrorKind::WouldBlock && Instant::now() < fim => thread::sleep(Duration::from_millis(15)),
                Err(_) => break None,
            }
        };
        drop(ouvinte);
        let Some(c) = c else { return };
        let _ = c.set_nonblocking(false);
        let _ = c.set_nodelay(true);
        let confere = |req: &tungstenite::handshake::server::Request, resp| {
            if req.uri().path() == caminho { Ok(resp) } else { Err(tungstenite::http::Response::builder().status(403).body(None).unwrap()) }
        };
        let Ok(mut ws) = tungstenite::accept_hdr(c, confere) else { return };
        let (tx, rx) = sync_channel::<Vec<u8>>(400);
        let parar = Arc::new(AtomicBool::new(false));
        let p2 = parar.clone();
        let quer_chave = Arc::new(AtomicBool::new(false));
        let q2 = quer_chave.clone();
        thread::spawn(move || receber(sock, destino, chave, tx, p2, q2, perda_teste, banda_teste));
        // ponte: entrega ao visor. De vez em quando lê o que vem dele: o pedido de fechar chega por ali
        // (sem ler, a ponte só notava quando um envio falhava, e quem transmite seguia mandando à toa).
        let _ = ws.get_mut().set_read_timeout(Some(Duration::from_millis(1)));
        let mut ult_leitura = Instant::now();
        loop {
            match rx.recv_timeout(Duration::from_millis(100)) {
                Ok(m) => {
                    if ws.send(tungstenite::Message::binary(m)).is_err() {
                        break;
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => break,
            }
            if ult_leitura.elapsed() >= Duration::from_millis(100) {
                ult_leitura = Instant::now();
                match ws.read() {
                    Ok(tungstenite::Message::Close(_)) => break,
                    Ok(tungstenite::Message::Binary(b)) if b.first() == Some(&3) => quer_chave.store(true, Ordering::SeqCst),
                    Ok(_) => {}
                    Err(tungstenite::Error::Io(e)) if matches!(e.kind(), ErrorKind::WouldBlock | ErrorKind::TimedOut) => {}
                    Err(_) => break,
                }
            }
        }
        parar.store(true, Ordering::SeqCst);
        let _ = ws.close(None);
        let _ = ws.flush();
    });
    Ok((porta, token, porta_udp, mapa))
}

struct Falta {
    desde: Instant,
    ultimo: Option<Instant>,
    vezes: u8,
}
struct Montagem {
    partes: Vec<Option<Vec<u8>>>,
    faltam: u16,
    chave: bool,
    desde: Instant,
}

/// Remonta os quadros, pede o que faltou e entrega o vídeo em ordem (o decodificador precisa de todos).
struct Recepcao {
    maior: Option<u32>,
    faltando: BTreeMap<u32, Falta>,
    montando: HashMap<(bool, u32), Montagem>,
    prontos: BTreeMap<u32, (Vec<u8>, bool)>,
    prox: u32,
    esperando_chave: bool,
    travado_desde: Option<Instant>,
    pli_ja: bool,
    rtt_ms: f64,
    recebidos: u32,
    perdidos: u32,
    recuperados: u32,
    /// por que recomeçou num quadro-chave: quadro que não chegou a tempo / visor sem dar conta
    pli_tempo: u32,
    pli_cheio: u32,
}

impl Recepcao {
    /// Do zero (sessão nova com quem transmite), mantendo os números para o registro.
    fn recomecar(&mut self) {
        let mut n = Recepcao::nova();
        n.rtt_ms = self.rtt_ms;
        n.recebidos = self.recebidos;
        n.perdidos = self.perdidos;
        n.recuperados = self.recuperados;
        n.pli_tempo = self.pli_tempo;
        n.pli_cheio = self.pli_cheio;
        *self = n;
    }
    fn nova() -> Recepcao {
        Recepcao {
            maior: None,
            faltando: BTreeMap::new(),
            montando: HashMap::new(),
            prontos: BTreeMap::new(),
            prox: 0,
            esperando_chave: true,
            travado_desde: None,
            pli_ja: false,
            rtt_ms: 60.0,
            recebidos: 0,
            perdidos: 0,
            recuperados: 0,
            pli_tempo: 0,
            pli_cheio: 0,
        }
    }

    /// Quanto esperar por um quadro de vídeo antes de desistir dele e pedir um quadro-chave.
    fn limite(&self) -> Duration {
        Duration::from_millis((self.rtt_ms * 3.0 + 80.0).clamp(150.0, 700.0) as u64)
    }

    fn dado(&mut self, marcas: u8, corpo: &[u8], agora: Instant, tx: &SyncSender<Vec<u8>>) {
        if corpo.len() < 12 {
            return;
        }
        let (seq, q, parte, partes) = (u32_em(corpo, 0), u32_em(corpo, 4), u16_em(corpo, 8), u16_em(corpo, 10));
        let pedaco = &corpo[12..];
        // numeração: buraco = pacotes perdidos (pede de volta no tique)
        match self.maior {
            None => {
                self.maior = Some(seq);
                self.recebidos += 1;
            }
            Some(m) if seq > m => {
                let buraco = seq - m - 1;
                if buraco > 0 {
                    for s in (m + 1..seq).take(1500) {
                        self.faltando.insert(s, Falta { desde: agora, ultimo: None, vezes: 0 });
                    }
                    self.perdidos += buraco;
                }
                self.maior = Some(seq);
                self.recebidos += 1;
            }
            Some(_) => {
                if self.faltando.remove(&seq).is_none() {
                    return; // repetido
                }
                self.recuperados += 1;
            }
        }
        let som = marcas & M_SOM != 0;
        if partes == 0 || parte >= partes || partes > 4000 {
            return;
        }
        if !som && !self.esperando_chave && q < self.prox {
            return; // quadro que já passou
        }
        let m = self.montando.entry((som, q)).or_insert_with(|| Montagem {
            partes: vec![None; partes as usize],
            faltam: partes,
            chave: marcas & M_CHAVE != 0,
            desde: agora,
        });
        if m.partes.len() != partes as usize {
            return;
        }
        if m.partes[parte as usize].is_none() {
            m.partes[parte as usize] = Some(pedaco.to_vec());
            m.faltam -= 1;
        }
        if m.faltam == 0 {
            let m = self.montando.remove(&(som, q)).unwrap();
            let quadro: Vec<u8> = m.partes.into_iter().flatten().flatten().collect();
            if som {
                let _ = tx.try_send(quadro); // som não espera o vídeo
            } else {
                // quem transmite numa versão antiga não marcava a chave em HEVC (byte 1 = 3): o próprio quadro diz
                let chave = m.chave || quadro.get(1).is_some_and(|b| b & 1 == 1);
                self.prontos.insert(q, (quadro, chave));
            }
        }
    }

    /// Entrega o vídeo em ordem. Devolve verdadeiro se precisa pedir um quadro-chave agora.
    fn entregar(&mut self, agora: Instant, tx: &SyncSender<Vec<u8>>) -> bool {
        let mut pli = false;
        loop {
            if self.esperando_chave {
                let k = self.prontos.range(self.prox..).find(|(_, (_, c))| *c).map(|(k, _)| *k);
                match k {
                    Some(k) => {
                        self.prontos = self.prontos.split_off(&k);
                        self.prox = k;
                        self.esperando_chave = false;
                        self.travado_desde = None;
                        self.montando.retain(|(s, q), _| *s || *q >= k);
                    }
                    None => {
                        self.prontos.retain(|_, (_, c)| *c);
                        break;
                    }
                }
            }
            if let Some((d, _)) = self.prontos.remove(&self.prox) {
                if tx.try_send(d).is_err() {
                    // o visor não está dando conta: recomeça num quadro-chave
                    self.esperando_chave = true;
                    self.pli_cheio += 1;
                    pli = true;
                }
                self.prox += 1;
                self.travado_desde = None;
                continue;
            }
            // o próximo não chegou; se já chegou coisa mais nova, ele pode ter se perdido
            let mais_novo = !self.prontos.is_empty() || self.montando.keys().any(|(s, q)| !*s && *q > self.prox);
            if mais_novo {
                let t = *self.travado_desde.get_or_insert(agora);
                if agora.duration_since(t) > self.limite() {
                    self.esperando_chave = true;
                    self.travado_desde = None;
                    self.montando.retain(|(s, _), _| *s);
                    self.pli_tempo += 1;
                    pli = true;
                    continue;
                }
            }
            break;
        }
        pli
    }

    /// Pacotes que faltam e já deu tempo de pedir (ou de pedir de novo).
    fn pedir(&mut self, agora: Instant) -> Vec<u32> {
        let espera = Duration::from_millis((self.rtt_ms * 1.3).max(20.0) as u64);
        let mut lista = Vec::new();
        self.faltando.retain(|s, f| {
            if agora.duration_since(f.desde) > Duration::from_secs(2) || f.vezes >= 8 {
                return false;
            }
            let vez = match f.ultimo {
                None => agora.duration_since(f.desde) >= Duration::from_millis(4), // folga para pacote fora de ordem
                Some(u) => agora.duration_since(u) >= espera,
            };
            if vez && lista.len() < 300 {
                lista.push(*s);
                f.ultimo = Some(agora);
                f.vezes += 1;
            }
            true
        });
        // montagens velhas (som incompleto, vídeo que não vai mais servir)
        self.montando.retain(|_, m| agora.duration_since(m.desde) < Duration::from_secs(3));
        if self.prontos.len() > 600 {
            self.prontos.clear();
            self.esperando_chave = true;
        }
        lista
    }
}

#[allow(clippy::too_many_arguments)]
fn receber(sock: UdpSocket, destino: SocketAddr, chave: String, tx: SyncSender<Vec<u8>>, parar: Arc<AtomicBool>, quer_chave: Arc<AtomicBool>, perda_teste: u32, banda_teste: u32) {
    // balde de teste: enche na taxa limite, até 80 ms de folga
    let mut balde = (Instant::now(), 0f64);
    let _ = sock.set_read_timeout(Some(Duration::from_millis(4)));
    let inicio = Instant::now();
    let mut r = Recepcao::nova();
    let mut buf = vec![0u8; 2048];
    let mut ult_ola: Option<Instant> = None;
    let mut ult_ping = inicio;
    let mut ult_pli: Option<Instant> = None;
    let mut ult_dado: Option<Instant> = None;
    let mut sorteio: u64 = 0x9e37_79b9_7f4a_7c15 ^ (inicio.elapsed().as_nanos() as u64 | 1);
    let mandar = |p: Vec<u8>| {
        let _ = sock.send_to(&p, destino);
    };
    let mut sal = [0u8; 16];
    if ring::rand::SystemRandom::new().fill(&mut sal).is_err() {
        return;
    }
    let mut k = chave_cifra(&chave, &sal);
    // chave anterior: guardada até chegar o primeiro dado na nova (quem transmite com versão antiga segue na sessão velha)
    let mut k_ant: Option<LessSafeKey> = None;
    let mut usando_ant = false; // o último dado abriu com a chave anterior
    let mut renovou_apos: Option<Instant> = None;
    while !parar.load(Ordering::Relaxed) {
        let agora = Instant::now();
        // apresentação: até chegar o primeiro dado, ou se parou de chegar (quem transmite pode ter nos esquecido)
        let precisa_ola = match ult_dado {
            None => true,
            Some(t) => agora.duration_since(t) > Duration::from_secs(2),
        };
        // parou de chegar depois de já ter chegado: sessão nova, com sal novo (chave nova) e recepção do zero.
        // Com o mesmo sal, quem transmite recomeçava a numeração na mesma chave (nonce repetido) e a imagem ficava parada
        if precisa_ola && ult_dado.is_some() && renovou_apos != ult_dado {
            let mut novo = [0u8; 16];
            if ring::rand::SystemRandom::new().fill(&mut novo).is_ok() {
                sal = novo;
                // guarda a chave que estava funcionando (a anterior, se era ela que abria os dados)
                let velha_k = std::mem::replace(&mut k, chave_cifra(&chave, &sal));
                if !usando_ant || k_ant.is_none() {
                    k_ant = Some(velha_k);
                }
                usando_ant = false;
                r.recomecar();
                ult_ola = None;
            }
            renovou_apos = ult_dado;
        }
        if precisa_ola && ult_ola.is_none_or(|t| agora.duration_since(t) >= Duration::from_millis(300)) {
            mandar(ola(&chave, &sal));
            ult_ola = Some(agora);
        }
        if agora.duration_since(ult_ping) >= Duration::from_millis(250) {
            let mut c = Vec::with_capacity(20);
            c.extend_from_slice(&(inicio.elapsed().as_micros() as u64).to_le_bytes());
            c.extend_from_slice(&(r.rtt_ms as u32).to_le_bytes());
            c.extend_from_slice(&r.recebidos.to_le_bytes());
            c.extend_from_slice(&r.perdidos.to_le_bytes());
            mandar(montar(T_PING, 0, &c));
            ult_ping = agora;
        }
        // sem nada por 15 s: a live acabou ou não dá para alcançar
        let sem_sinal = match ult_dado {
            None => agora.duration_since(inicio) > Duration::from_secs(15),
            Some(t) => agora.duration_since(t) > Duration::from_secs(15),
        };
        if sem_sinal {
            break;
        }
        // pede de volta o que perdeu
        let nack = r.pedir(agora);
        if !nack.is_empty() {
            let corpo: Vec<u8> = nack.iter().flat_map(|s| s.to_le_bytes()).collect();
            mandar(montar(T_NACK, 0, &corpo));
        }
        let mut pli = r.entregar(agora, &tx);
        // o visor descartou quadros (fila cheia, erro, janela voltando de minimizada): pede um quadro-chave
        if quer_chave.swap(false, Ordering::SeqCst) {
            pli = true;
            r.pli_ja = false;
        }
        // ainda esperando um quadro-chave: lembra quem transmite de vez em quando
        if r.esperando_chave && ult_dado.is_some() && !r.pli_ja {
            pli = true;
        }
        if pli && ult_pli.is_none_or(|t| agora.duration_since(t) >= Duration::from_millis((r.rtt_ms * 2.0).max(400.0) as u64)) {
            mandar(montar(T_PLI, 0, &[]));
            ult_pli = Some(agora);
            r.pli_ja = true;
        }
        if !r.esperando_chave {
            r.pli_ja = false;
        }
        match sock.recv_from(&mut buf) {
            Ok((n, de)) if de == destino => {
                if banda_teste > 0 {
                    let por_s = banda_teste as f64 * 125.0;
                    balde.1 = (balde.1 + balde.0.elapsed().as_secs_f64() * por_s).min(por_s * 0.08);
                    balde.0 = Instant::now();
                    if balde.1 < n as f64 {
                        continue;
                    }
                    balde.1 -= n as f64;
                }
                if perda_teste > 0 {
                    sorteio ^= sorteio << 13;
                    sorteio ^= sorteio >> 7;
                    sorteio ^= sorteio << 17;
                    if sorteio % 100 < perda_teste as u64 {
                        continue;
                    }
                }
                let n = if n > 2 && buf[2] == T_DADO {
                    // na troca de chave, tenta a nova numa cópia e, se não abrir, a antiga
                    let copia = k_ant.as_ref().map(|_| buf[..n].to_vec());
                    match abrir(&k, &mut buf[..n]) {
                        Some(m) => {
                            // primeiro dado da sessão nova: o que veio da velha nesse meio-tempo sai da recepção
                            if k_ant.take().is_some() && usando_ant {
                                r.recomecar();
                            }
                            usando_ant = false;
                            m
                        }
                        None => match (&k_ant, copia) {
                            (Some(ka), Some(c)) => {
                                buf[..n].copy_from_slice(&c);
                                match abrir(ka, &mut buf[..n]) {
                                    Some(m) => {
                                        usando_ant = true;
                                        m
                                    }
                                    None => continue,
                                }
                            }
                            _ => continue,
                        },
                    }
                } else {
                    n
                };
                let Some((tipo, marcas, corpo)) = ler(&buf[..n]) else { continue };
                match tipo {
                    T_DADO => {
                        ult_dado = Some(Instant::now());
                        r.dado(marcas, corpo, Instant::now(), &tx);
                    }
                    T_PONG if corpo.len() >= 8 => {
                        let t = u64::from_le_bytes(corpo[..8].try_into().unwrap());
                        let agora_us = inicio.elapsed().as_micros() as u64;
                        if agora_us >= t {
                            let ms = (agora_us - t) as f64 / 1000.0;
                            r.rtt_ms = r.rtt_ms * 0.8 + ms * 0.2;
                        }
                    }
                    T_FIM => break,
                    _ => {}
                }
            }
            _ => {}
        }
    }
    for _ in 0..2 {
        mandar(montar(T_TCHAU, 0, &[]));
    }
    crate::log("info", &format!("live por UDP: {} pacotes, {} perdidos ({} recuperados), ping {:.0} ms, recomeços: {} por atraso, {} por fila cheia", r.recebidos, r.perdidos, r.recuperados, r.rtt_ms, r.pli_tempo, r.pli_cheio));
}
