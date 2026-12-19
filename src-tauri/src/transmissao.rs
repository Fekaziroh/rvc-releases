//! Envia o vídeo codificado direto para quem assiste, pela rede Radmin.
//! Dois caminhos, na mesma porta: UDP (desde a 1.2: pacotes numerados, reenvio do que se perdeu, ver live_udp.rs)
//! e WebSocket por TCP (versões antigas, e quando o UDP não passa). Quem atrasa perde quadros
//! até o próximo quadro-chave (os outros não são afetados).
use std::collections::VecDeque;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, SocketAddrV4, TcpListener, UdpSocket};
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use crate::captura::Quadro;
use crate::live_udp::{self, EstadoUdp};

struct Espectador {
    fila: Arc<Fila>,
    esperando_chave: bool,
    /// de onde assiste (para mostrar quem está na live)
    ip: IpAddr,
    /// quem assiste por UDP: endereço e o que ele relata
    udp: Option<(SocketAddr, Arc<EstadoUdp>)>,
    /// quadros jogados fora porque a fila dele encheu (internet dele não deu conta)
    descartes: u32,
    /// sal do OLA de quem assiste por UDP: um sal novo do mesmo endereço é uma sessão nova (chave nova, numeração do zero)
    sal: [u8; 16],
}

/// Fila de cada espectador. O som passa na frente do vídeo e nunca é jogado fora por causa dele
/// (antes os dois dividiam a mesma fila: com o vídeo atrasado, o som era descartado e dava pipoco).
/// Pedidos de reenvio (UDP) passam na frente de tudo.
struct Fila {
    dentro: Mutex<Dentro>,
    tem: Condvar,
}
#[derive(Default)]
struct Dentro {
    som: VecDeque<Arc<Vec<u8>>>,
    video: VecDeque<Arc<Vec<u8>>>,
    reenvio: VecDeque<u32>,
    fechada: bool,
}
/// ~0,6 s de vídeo a 60 qps
const MAX_VIDEO: usize = 40;
/// ~1,5 s de som
const MAX_SOM: usize = 150;
const MAX_REENVIO: usize = 4000;

enum Entrou {
    Sim,
    Cheia,
    Fechada,
}

enum Item {
    Quadro(Arc<Vec<u8>>),
    Reenvio(Vec<u32>),
}

impl Fila {
    fn nova() -> Arc<Fila> {
        Arc::new(Fila { dentro: Mutex::new(Dentro::default()), tem: Condvar::new() })
    }
    fn video(&self, p: Arc<Vec<u8>>) -> Entrou {
        let mut d = self.dentro.lock().unwrap();
        if d.fechada {
            return Entrou::Fechada;
        }
        if d.video.len() >= MAX_VIDEO {
            return Entrou::Cheia;
        }
        d.video.push_back(p);
        self.tem.notify_one();
        Entrou::Sim
    }
    /// falso: o espectador saiu
    fn som(&self, p: Arc<Vec<u8>>) -> bool {
        let mut d = self.dentro.lock().unwrap();
        if d.fechada {
            return false;
        }
        if d.som.len() >= MAX_SOM {
            d.som.pop_front();
        }
        d.som.push_back(p);
        self.tem.notify_one();
        true
    }
    fn reenviar(&self, seqs: impl Iterator<Item = u32>) {
        let mut d = self.dentro.lock().unwrap();
        if d.fechada {
            return;
        }
        for s in seqs {
            if d.reenvio.len() < MAX_REENVIO {
                d.reenvio.push_back(s);
            }
        }
        self.tem.notify_one();
    }
    /// Espera o próximo item. None: fechou.
    fn proximo(&self) -> Option<Item> {
        let mut d = self.dentro.lock().unwrap();
        loop {
            if let Some(i) = Self::urgente(&mut d) {
                return Some(i);
            }
            if let Some(p) = d.video.pop_front() {
                return Some(Item::Quadro(p));
            }
            if d.fechada {
                return None;
            }
            d = self.tem.wait(d).unwrap();
        }
    }
    /// Sem esperar: só reenvio e som (enquanto um quadro de vídeo grande ainda está saindo).
    fn prioritario(&self) -> Option<Item> {
        Self::urgente(&mut self.dentro.lock().unwrap())
    }
    fn urgente(d: &mut Dentro) -> Option<Item> {
        if !d.reenvio.is_empty() {
            return Some(Item::Reenvio(d.reenvio.drain(..).collect()));
        }
        d.som.pop_front().map(Item::Quadro)
    }
    fn fechada(&self) -> bool {
        self.dentro.lock().unwrap().fechada
    }
    fn fechar(&self) {
        let mut d = self.dentro.lock().unwrap();
        d.fechada = true;
        d.som.clear();
        d.video.clear();
        d.reenvio.clear();
        self.tem.notify_all();
    }
}

/// (só para o enviar_pacote reaproveitar o "q.chave" de antes)
struct Chave {
    chave: bool,
}

pub struct Servidor {
    pub porta: u16,
    /// código secreto da live: só quem está na sala recebe (pelo canal da sala) e só com ele dá para assistir
    pub chave: String,
    espectadores: Mutex<Vec<Espectador>>,
    pub pedir_chave: Arc<AtomicBool>,
    pub descartes: AtomicU32,
    /// blocos de 10 ms seguidos em silêncio (só depois de 30 deles o som para de ser enviado)
    silencio: AtomicU32,
    /// encoder AAC (criado no primeiro som com o AAC ligado; Err = não abriu neste PC, segue em PCM)
    aac: Mutex<Option<Result<crate::aac::Aac, ()>>>,
    udp: Arc<UdpSocket>,
    /// a mesma porta no IPv6 da internet (Conexão > Só IPv6), se este PC tiver IPv6
    udp6: Option<Arc<UdpSocket>>,
    pub ip6: Option<Ipv6Addr>,
    /// IPv4 direto: socket próprio (sem o Radmin) e o endereço da internet dele, pelo STUN
    udp4n: Option<Arc<UdpSocket>>,
    pub mapa4: Mutex<Option<SocketAddrV4>>,
    /// fechado de vez (repasse trocado ou parado): as threads saem e a porta volta a ficar livre
    fechado: AtomicBool,
    /// sem live no ar (a principal fica aberta entre uma live e outra): o STUN para de ser consultado
    pub parado: AtomicBool,
}

impl Servidor {
    pub fn iniciar(ip: Ipv4Addr) -> Result<Arc<Servidor>, String> {
        // TCP e UDP no mesmo número de porta (quem assiste só precisa saber um)
        let mut achou = None;
        for porta in 47830..47850 {
            let Ok(l) = TcpListener::bind((ip, porta)) else { continue };
            let Ok(u) = live_udp::socket_udp(SocketAddr::V4(SocketAddrV4::new(ip, porta))) else { continue };
            achou = Some((l, u, porta));
            break;
        }
        let (ouvinte, udp, porta) = achou.ok_or("sem porta livre para a transmissão (47830-47849)")?;
        let chave = crate::arquivos::id_novo();
        // IPv6: a mesma porta em todos os endereços IPv6 (só entra quem tem o código da live, como no Radmin)
        let ip6 = live_udp::meu_ipv6();
        let udp6 = ip6.and_then(|_| live_udp::socket_udp(SocketAddr::new(IpAddr::V6(Ipv6Addr::UNSPECIFIED), porta)).ok()).map(Arc::new);
        // IPv4 direto: outro socket, em qualquer porta (o STUN diz como ele aparece na internet)
        let (udp4n, mapa4) = match live_udp::socket_udp(SocketAddr::V4(SocketAddrV4::new(Ipv4Addr::UNSPECIFIED, 0))) {
            Ok(s) => match live_udp::mapeado(&s) {
                Some(m) => (Some(Arc::new(s)), Some(m)),
                None => (None, None),
            },
            Err(_) => (None, None),
        };
        let srv = Arc::new(Servidor {
            porta,
            chave: chave.clone(),
            espectadores: Mutex::new(Vec::new()),
            pedir_chave: Arc::new(AtomicBool::new(false)),
            descartes: AtomicU32::new(0),
            silencio: AtomicU32::new(0),
            aac: Mutex::new(None),
            udp: Arc::new(udp),
            ip6: udp6.as_ref().and(ip6),
            udp6: udp6.clone(),
            udp4n: udp4n.clone(),
            mapa4: Mutex::new(mapa4),
            fechado: AtomicBool::new(false),
            parado: AtomicBool::new(false),
        });
        let s2 = srv.clone();
        // sem bloquear para sempre no accept: assim dá para ver que o servidor fechou e soltar a porta
        let _ = ouvinte.set_nonblocking(true);
        thread::spawn(move || {
            loop {
                if s2.fechado.load(Ordering::SeqCst) {
                    break;
                }
                let Ok((c, _)) = ouvinte.accept() else {
                    thread::sleep(Duration::from_millis(250)); // nada chegando (ou erro passageiro)
                    continue;
                };
                let _ = c.set_nonblocking(false);
                let Ok(SocketAddr::V4(de)) = c.peer_addr() else { continue };
                if !crate::eh_radmin(de.ip()) && !de.ip().is_loopback() {
                    continue; // só a rede virtual, Radmin ou Tailscale (ou a própria prévia, sem ela)
                }
                let s3 = s2.clone();
                let caminho = format!("/{chave}");
                thread::spawn(move || {
                    let _ = c.set_nodelay(true);
                    // sem prazo, uma conexão que não manda nada (ou um espectador que parou de ler) prendia a thread para sempre
                    let _ = c.set_read_timeout(Some(Duration::from_secs(5)));
                    let _ = c.set_write_timeout(Some(Duration::from_secs(10)));
                    // sem o código certo no endereço, a conexão é recusada (alguém da rede Radmin fora da sala)
                    let confere = |req: &tungstenite::handshake::server::Request, resp| {
                        if req.uri().path() == caminho { Ok(resp) } else { Err(tungstenite::http::Response::builder().status(403).body(None).unwrap()) }
                    };
                    let Ok(mut ws) = tungstenite::accept_hdr(c, confere) else { return };
                    let fila = Fila::nova();
                    s3.espectadores.lock().unwrap().push(Espectador { fila: fila.clone(), esperando_chave: true, ip: IpAddr::V4(*de.ip()), udp: None, descartes: 0, sal: [0; 16] });
                    s3.pedir_chave.store(true, Ordering::SeqCst);
                    // de vez em quando lê o que vem do visor: o pedido de quadro-chave (3) chega por ali
                    // (sem ele, quem perdia um quadro esperava o próximo quadro-chave, até 4 s parado)
                    let _ = ws.get_mut().set_read_timeout(Some(Duration::from_millis(1)));
                    let mut ult_leitura = Instant::now();
                    while let Some(item) = fila.proximo() {
                        let Item::Quadro(msg) = item else { continue };
                        if ws.send(tungstenite::Message::binary(msg.as_ref().clone())).is_err() {
                            break;
                        }
                        if ult_leitura.elapsed() >= Duration::from_millis(100) {
                            ult_leitura = Instant::now();
                            match ws.read() {
                                Ok(tungstenite::Message::Binary(b)) if b.first() == Some(&3) => s3.pedir_chave.store(true, Ordering::SeqCst),
                                Ok(tungstenite::Message::Close(_)) => break,
                                Ok(_) => {}
                                Err(tungstenite::Error::Io(e)) if matches!(e.kind(), std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut) => {}
                                Err(_) => break,
                            }
                        }
                    }
                    fila.fechar();
                    let _ = ws.close(None);
                });
            }
        });
        let (s4, u4) = (srv.clone(), srv.udp.clone());
        thread::spawn(move || ouvir_udp(s4, u4));
        if let Some(u6) = udp6 {
            let s6 = srv.clone();
            thread::spawn(move || ouvir_udp(s6, u6));
        }
        if let Some(u4) = udp4n {
            let s4 = srv.clone();
            thread::spawn(move || ouvir_udp(s4, u4));
        }
        Ok(srv)
    }

    pub fn quantos(&self) -> usize {
        self.espectadores.lock().unwrap().len()
    }

    /// Endereços de quem está assistindo agora.
    pub fn ips(&self) -> Vec<String> {
        self.espectadores.lock().unwrap().iter().map(|e| e.ip.to_string()).collect()
    }

    /// Maior perda (%) e maior ping (ms) entre quem assiste por UDP, desde a última leitura.
    /// Cada espectador: ip, se é UDP, perda (%), ping (ms) e quadros descartados. Para a taxa não cair para todos
    /// por causa de um só com internet ruim (registro de 09/12: um com 83% de perda derrubava a live de todos).
    pub fn rede(&self) -> Vec<(String, bool, f64, u32, u32)> {
        let l = self.espectadores.lock().unwrap();
        l.iter()
            .map(|e| match &e.udp {
                Some((_, est)) => (e.ip.to_string(), true, est.perda() * 100.0, est.rtt_ms.load(Ordering::Relaxed), e.descartes),
                None => (e.ip.to_string(), false, 0.0, 0, e.descartes),
            })
            .collect()
    }

    /// Cabeçalho de 14 bytes: tipo(1)=1, marcas(1: bit 0 = quadro-chave, bit 1 = HEVC), tempo em µs (8), largura (2), altura (2).
    pub fn enviar(&self, q: &Quadro) {
        let mut pacote = Vec::with_capacity(14 + q.dados.len());
        pacote.push(1u8);
        pacote.push(q.chave as u8 | (q.hevc as u8) << 1);
        pacote.extend_from_slice(&q.ts_us.to_le_bytes());
        pacote.extend_from_slice(&(q.largura as u16).to_le_bytes());
        pacote.extend_from_slice(&(q.altura as u16).to_le_bytes());
        pacote.extend_from_slice(&q.dados);
        self.enviar_pacote(Arc::new(pacote), q.chave);
    }

    /// Live repassada: o pacote já vem pronto de quem transmite (vídeo: tipo 1; som: tipo 2) e só é reenviado.
    pub fn repassar(&self, pacote: Arc<Vec<u8>>) {
        match pacote.first() {
            Some(1) if pacote.len() > 14 => {
                let chave = pacote[1] & 1 == 1;
                self.enviar_pacote(pacote, chave);
            }
            Some(2) if pacote.len() > 10 => {
                let mut lista = self.espectadores.lock().unwrap();
                lista.retain(|e| e.fila.som(pacote.clone()));
            }
            _ => {}
        }
    }

    fn enviar_pacote(&self, pacote: Arc<Vec<u8>>, chave: bool) {
        let q = Chave { chave };
        let mut lista = self.espectadores.lock().unwrap();
        lista.retain_mut(|e| {
            if e.esperando_chave && !q.chave {
                return true;
            }
            match e.fila.video(pacote.clone()) {
                Entrou::Sim => {
                    e.esperando_chave = false;
                    true
                }
                Entrou::Cheia => {
                    e.esperando_chave = true;
                    e.descartes += 1;
                    self.descartes.fetch_add(1, Ordering::Relaxed);
                    self.pedir_chave.store(true, Ordering::SeqCst);
                    true
                }
                Entrou::Fechada => false,
            }
        });
    }

    /// Som do computador: tipo(1)=2, reservado(1), tempo em µs (8), PCM 16 bits estéreo 48 kHz.
    pub fn enviar_som(&self, ts_us: u64, pcm: &[u8]) {
        // PCM 16 bits estéreo 48 kHz, como saiu do Windows (antes ia em 24 kHz pela média de dois quadros:
        // ficava abafado e áspero). Silêncio só deixa de ser enviado depois de 300 ms seguidos: som baixinho
        // (fim de uma música, passos) continua indo, e o visor não fica abrindo e fechando o som.
        let silencioso = pcm.chunks_exact(2).all(|b| i16::from_le_bytes([b[0], b[1]]).unsigned_abs() < 8);
        if silencioso {
            if self.silencio.fetch_add(1, Ordering::Relaxed) >= 30 {
                return;
            }
        } else {
            self.silencio.store(0, Ordering::Relaxed);
        }
        if crate::aac::LIGADO.load(Ordering::Relaxed) {
            let mut g = self.aac.lock().unwrap();
            let enc = g.get_or_insert_with(|| {
                crate::aac::Aac::novo().map_err(|e| crate::sistema::registrar("aviso", &format!("som da live em AAC: {e} (segue sem compressão)")))
            });
            if let Ok(enc) = enc {
                // tipo 2, formato 2 = AAC (1 quadro por pacote)
                let mut quadros = Vec::new();
                if let Err(e) = enc.codificar(pcm, |q| {
                    let mut p = Vec::with_capacity(10 + q.len());
                    p.push(2u8);
                    p.push(2u8);
                    p.extend_from_slice(&ts_us.to_le_bytes());
                    p.extend_from_slice(q);
                    quadros.push(Arc::new(p));
                }) {
                    crate::sistema::registrar("aviso", &format!("som da live em AAC: {e} (segue sem compressão)"));
                    *g = Some(Err(()));
                }
                drop(g);
                let mut lista = self.espectadores.lock().unwrap();
                for p in quadros {
                    lista.retain(|e| e.fila.som(p.clone()));
                }
                return;
            }
        }
        let mut pacote = Vec::with_capacity(10 + pcm.len());
        pacote.push(2u8);
        pacote.push(0u8); // 0 = 48 kHz
        pacote.extend_from_slice(&ts_us.to_le_bytes());
        pacote.extend_from_slice(pcm);
        let pacote = Arc::new(pacote);
        let mut lista = self.espectadores.lock().unwrap();
        lista.retain(|e| e.fila.som(pacote.clone()));
    }

    /// Só IPv6: quem vai assistir avisou (pelo app) o endereço dele. Manda uns pacotinhos para lá, para o roteador e o
    /// firewall deste PC tratarem o que vier dele como resposta e deixarem entrar. O conteúdo é lixo: o outro lado ignora.
    pub fn furar(&self, para: SocketAddr) {
        let sock = match para {
            SocketAddr::V6(a) if live_udp::ipv6_da_internet(a.ip()) => &self.udp6,
            SocketAddr::V4(a) if crate::previa::publico(&IpAddr::V4(*a.ip())) => &self.udp4n,
            _ => return,
        };
        if let Some(s) = sock {
            for _ in 0..3 {
                let _ = s.send_to(&[0u8], para);
            }
        }
    }

    /// Socket por onde falar com esse endereço (Radmin, IPv6 ou IPv4 direto).
    fn sock_para(&self, de: &SocketAddr) -> &UdpSocket {
        let s = match de {
            SocketAddr::V6(_) => self.udp6.as_ref(),
            SocketAddr::V4(a) if !crate::eh_radmin(a.ip()) => self.udp4n.as_ref(),
            _ => None,
        };
        s.unwrap_or(&self.udp)
    }

    /// Desliga todos os espectadores (fim da transmissão).
    /// Para de vez: tira todo mundo e deixa as threads saírem (sem isso, cada repasse trocado prendia uma porta,
    /// e depois de uns 19 a sua própria live não achava porta livre).
    pub fn fechar(&self) {
        self.fechado.store(true, Ordering::SeqCst);
        self.desconectar_todos();
    }

    pub fn desconectar_todos(&self) {
        let mut lista = self.espectadores.lock().unwrap();
        for e in lista.iter() {
            e.fila.fechar();
            if let Some((de, _)) = &e.udp {
                let fim = live_udp::montar(live_udp::T_FIM, 0, &[]);
                let sock = self.sock_para(de);
                for _ in 0..3 {
                    let _ = sock.send_to(&fim, de);
                }
            }
        }
        lista.clear();
    }
}

/// Recebe de quem assiste por UDP: apresentação, pedidos de reenvio, de quadro-chave, pings e despedida.
fn ouvir_udp(srv: Arc<Servidor>, sock: Arc<UdpSocket>) {
    let _ = sock.set_read_timeout(Some(Duration::from_millis(250)));
    let mut buf = vec![0u8; 2048];
    let mut faxina = Instant::now();
    // IPv4 direto: pergunta ao STUN de tempos em tempos (mantém o caminho aberto no roteador e vê se o endereço mudou)
    let direto4 = srv.udp4n.as_ref().is_some_and(|u| Arc::ptr_eq(u, &sock));
    let stun = if direto4 { live_udp::servidor_stun() } else { None };
    let mut ult_stun = Instant::now();
    loop {
        if srv.fechado.load(Ordering::SeqCst) {
            return;
        }
        if let Some(s) = stun.filter(|_| !srv.parado.load(Ordering::Relaxed)) {
            if ult_stun.elapsed() >= Duration::from_secs(20) {
                ult_stun = Instant::now();
                let _ = sock.send_to(&live_udp::pedido_stun(), s);
            }
        }
        // quem sumiu (sem ping por 6 s) sai da lista
        if faxina.elapsed() >= Duration::from_secs(1) {
            faxina = Instant::now();
            let agora = live_udp::agora_ms();
            srv.espectadores.lock().unwrap().retain(|e| match &e.udp {
                Some((_, est)) if agora.saturating_sub(est.visto_ms.load(Ordering::Relaxed)) > 6000 => {
                    e.fila.fechar();
                    false
                }
                _ => true,
            });
        }
        // erros do Windows (porta do outro lado fechada) chegam como erro de leitura: só ignora
        let (n, de) = match sock.recv_from(&mut buf) {
            Ok(r) => r,
            _ => continue,
        };
        if direto4 && Some(de) == stun {
            if let Some(m) = live_udp::ler_stun(&buf[..n]) {
                *srv.mapa4.lock().unwrap() = Some(m);
            }
            continue;
        }
        // só a rede Radmin, o IPv6 da internet ou (no socket do IPv4 direto) a internet
        match de {
            SocketAddr::V4(a) if crate::eh_radmin(a.ip()) && !direto4 => {}
            SocketAddr::V4(a) if direto4 && crate::previa::publico(&IpAddr::V4(*a.ip())) => {}
            SocketAddr::V6(a) if live_udp::ipv6_da_internet(a.ip()) => {}
            _ => continue,
        }
        let Some((tipo, _, corpo)) = live_udp::ler(&buf[..n]) else { continue };
        let mut l = srv.espectadores.lock().unwrap();
        let mut i = l.iter().position(|e| e.udp.as_ref().is_some_and(|(a, _)| *a == de));
        // OLA com sal novo de quem já assiste: voltou depois de uma queda e recomeçou do zero. Fecha a sessão velha
        // e abre outra (seguir na velha travava a imagem: a numeração e a chave não batiam mais)
        if let (live_udp::T_OLA, Some(j)) = (tipo, i) {
            if corpo.len() == 32 && corpo[..16] == live_udp::prova(&srv.chave) && corpo[16..] != l[j].sal {
                l[j].fila.fechar();
                l.remove(j);
                i = None;
            }
        }
        match (tipo, i) {
            (live_udp::T_OLA, None) => {
                // sem o código certo, ninguém entra (alguém da rede Radmin fora da sala)
                if corpo.len() != 32 || corpo[..16] != live_udp::prova(&srv.chave) || l.len() >= 16 {
                    continue;
                }
                let k = live_udp::chave_cifra(&srv.chave, &corpo[16..]);
                let fila = Fila::nova();
                let est = Arc::new(EstadoUdp::default());
                est.tocar();
                let mut sal = [0u8; 16];
                sal.copy_from_slice(&corpo[16..]);
                l.push(Espectador { fila: fila.clone(), esperando_chave: true, ip: de.ip(), udp: Some((de, est.clone())), descartes: 0, sal });
                srv.pedir_chave.store(true, Ordering::SeqCst);
                let s = sock.clone();
                thread::spawn(move || enviar_udp(s, de, fila, est, k));
            }
            (live_udp::T_OLA, Some(i)) => l[i].udp.as_ref().unwrap().1.tocar(),
            (live_udp::T_NACK, Some(i)) => {
                l[i].udp.as_ref().unwrap().1.tocar();
                l[i].fila.reenviar(corpo.chunks_exact(4).take(400).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]])));
            }
            (live_udp::T_PLI, Some(i)) => {
                l[i].udp.as_ref().unwrap().1.tocar();
                l[i].esperando_chave = true;
                srv.pedir_chave.store(true, Ordering::SeqCst);
            }
            (live_udp::T_PING, Some(i)) => {
                let est = l[i].udp.as_ref().unwrap().1.clone();
                drop(l);
                est.tocar();
                if corpo.len() >= 20 {
                    let u = |k: usize| u32::from_le_bytes([corpo[k], corpo[k + 1], corpo[k + 2], corpo[k + 3]]);
                    est.rtt_ms.store(u(8), Ordering::Relaxed);
                    est.recebidos.store(u(12), Ordering::Relaxed);
                    est.perdidos.store(u(16), Ordering::Relaxed);
                }
                let _ = sock.send_to(&live_udp::montar(live_udp::T_PONG, 0, &corpo[..corpo.len().min(8)]), de);
            }
            (live_udp::T_TCHAU, Some(i)) => {
                l[i].fila.fechar();
                l.remove(i);
            }
            _ => {}
        }
    }
}

/// Manda a um espectador por UDP: corta cada quadro em pacotes numerados, guarda os últimos (~2 s)
/// para reenviar o que ele pedir, e solta o vídeo no ritmo, intercalando o som e os reenvios.
/// Numera e guarda no histórico (para reenviar o que for pedido) o pacote que vai sair agora.
fn guardar<'a>(hist: &'a mut VecDeque<Vec<u8>>, hist_ini: &mut u32, seq: &mut u32, p: Vec<u8>) -> &'a Vec<u8> {
    const HIST: usize = 3000;
    hist.push_back(p);
    if hist.len() > HIST {
        hist.pop_front();
        *hist_ini = hist_ini.wrapping_add(1);
    }
    *seq = seq.wrapping_add(1);
    hist.back().unwrap()
}

fn enviar_udp(sock: Arc<UdpSocket>, para: SocketAddr, fila: Arc<Fila>, _est: Arc<EstadoUdp>, k: ring::aead::LessSafeKey) {
    const HIST: usize = 3000;
    let mut seq: u32 = 0;
    let (mut nv, mut ns) = (0u32, 0u32);
    let mut hist: VecDeque<Vec<u8>> = VecDeque::with_capacity(HIST);
    let mut hist_ini: u32 = 0; // seq de hist[0]
    // vídeo já cortado, ainda não enviado: (quadro, parte, partes, marcas, pedaço). O número (seq) só é dado na hora
    // de sair: numerado antes, o som (que sai na frente) pulava a numeração, quem assiste achava que os pedaços
    // na fila tinham se perdido e pedia de novo; saía tudo duas vezes e a taxa despencava (registro de 07/12: 71% "perdidos", todos "recuperados").
    let mut pendentes: VecDeque<(u32, u16, u16, u8, Vec<u8>)> = VecDeque::new();
    let mut balde = live_udp::Balde::novo();
    live_udp::ENVIANDO.fetch_add(1, Ordering::Relaxed);
    struct Saiu;
    impl Drop for Saiu {
        fn drop(&mut self) {
            live_udp::ENVIANDO.fetch_sub(1, Ordering::Relaxed);
        }
    }
    let _saiu = Saiu;
    loop {
        let primeiro = if pendentes.is_empty() { fila.proximo() } else { fila.prioritario() };
        if primeiro.is_none() && (pendentes.is_empty() || fila.fechada()) {
            break;
        }
        // tudo o que é urgente sai agora (antes saía um som por rodada, e durante um quadro-chave
        // grande o som ia ficando para trás: buraco de ~80 ms a cada 4 s)
        let mut item = primeiro;
        while let Some(it) = item.take() {
            match it {
            Item::Reenvio(seqs) => {
                for s in seqs {
                    let Some(p) = s.checked_sub(hist_ini).and_then(|k| hist.get(k as usize)) else { continue };
                    // reenvio só com folga no limite de envio: pedidos demais (ou de propósito) não tomam o upload de todos
                    if !balde.cabe(p.len()) { break; }
                    balde.gastar(p.len());
                    let _ = sock.send_to(p, para);
                }
            }
            Item::Quadro(m) => {
                let som = m.first() == Some(&2);
                let marcas = if som { live_udp::M_SOM } else if m.get(1).is_some_and(|b| b & 1 == 1) { live_udp::M_CHAVE } else { 0 }; // bit 1: chave (HEVC vale 3)
                let q = if som {
                    ns = ns.wrapping_add(1);
                    ns
                } else {
                    nv = nv.wrapping_add(1);
                    nv
                };
                let partes = m.len().div_ceil(live_udp::MAXP).max(1);
                // (quadro absurdo de grande não sai: nunca acontece na prática)
                for (i, pedaco) in m.chunks(live_udp::MAXP).enumerate().take(if partes > 4000 { 0 } else { partes }) {
                    if som {
                        let d = live_udp::dado(seq, q, i as u16, partes as u16, marcas, pedaco, &k);
                        let p = guardar(&mut hist, &mut hist_ini, &mut seq, d);
                        balde.gastar(p.len());
                        let _ = sock.send_to(p, para);
                    } else {
                        pendentes.push_back((q, i as u16, partes as u16, marcas, pedaco.to_vec()));
                    }
                }
            }
            }
            item = fila.prioritario();
        }
        // o vídeo pendente que cabe no ritmo agora; se nada cabe, dorme uma vez e volta ao começo
        // (onde o som e os reenvios passam na frente)
        let mut foram = 0;
        while let Some((_, _, _, _, pedaco)) = pendentes.front() {
            let n = pedaco.len() + 16 + 28;
            if !balde.cabe(n) {
                if foram == 0 {
                    balde.dormir(n);
                }
                break;
            }
            let (q, i, partes, marcas, pedaco) = pendentes.pop_front().unwrap();
            let d = live_udp::dado(seq, q, i, partes, marcas, &pedaco, &k);
            let p = guardar(&mut hist, &mut hist_ini, &mut seq, d);
            balde.gastar(p.len());
            let _ = sock.send_to(p, para);
            foram += 1;
        }
    }
}
