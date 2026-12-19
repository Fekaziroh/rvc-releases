//! Captura nativa da tela/janela (Windows Graphics Capture) e codificação H.264 na placa
//! de vídeo (Media Foundation). Tudo fica na placa: captura -> conversão para NV12 -> encoder.
use std::mem::ManuallyDrop;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering, AtomicU32};
use std::sync::{mpsc, Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use windows::core::{IInspectable, Interface, PWSTR};
use windows::Win32::System::Variant::{VARIANT, VARIANT_0, VARIANT_0_0, VARIANT_0_0_0, VT_BOOL, VT_UI4};
use windows::Foundation::TypedEventHandler;
use windows::Graphics::Capture::{Direct3D11CaptureFramePool, GraphicsCaptureItem};
use windows::Graphics::DirectX::Direct3D11::IDirect3DDevice;
use windows::Graphics::DirectX::DirectXPixelFormat;
use windows::Win32::Foundation::{HMODULE, HWND};
use windows::Win32::Graphics::Direct3D::{D3D_DRIVER_TYPE_HARDWARE, D3D_DRIVER_TYPE_UNKNOWN};
use windows::Win32::Graphics::Direct3D11::*;
use windows::Win32::Graphics::Dxgi::Common::*;
use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIAdapter, IDXGIAdapter1, IDXGIDevice, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE};
use windows::Win32::Graphics::Gdi::HMONITOR;
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::Media::{timeBeginPeriod, timeEndPeriod};
use windows::Win32::System::Com::CoTaskMemFree;
use windows::Win32::System::WinRT::Direct3D11::{CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess};
use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;
use windows::Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED};

type R<T> = std::result::Result<T, String>;

trait Contexto<T> {
    fn ctx(self, onde: &str) -> R<T>;
}
impl<T> Contexto<T> for windows::core::Result<T> {
    fn ctx(self, onde: &str) -> R<T> {
        self.map_err(|e| format!("{onde}: {e}"))
    }
}

/// Permite mover objetos COM da placa entre threads (o contexto D3D está protegido por trava).
struct Enviavel<T>(T);
unsafe impl<T> Send for Enviavel<T> {}
unsafe impl<T> Sync for Enviavel<T> {}

#[derive(Clone, Deserialize)]
pub struct Pedido {
    pub fonte: String,
    /// 0 = resolução da própria fonte (Nativa)
    pub largura_max: u32,
    pub altura_max: u32,
    pub fps: u32,
    pub mbps: u32,
    /// HEVC: todos na sala decodificam (gasta ~35% menos para a mesma imagem). Sem encoder HEVC na placa, fica H.264.
    #[serde(default)]
    pub hevc: bool,
}

#[derive(Clone, Default, Serialize)]
pub struct Info {
    pub largura: u32,
    pub altura: u32,
    pub fps: u32,
    pub encoder: String,
    pub hevc: bool,
    pub placa: String,
    pub fps_medido: f32,
    pub mbps_medido: f32,
    pub capturados_por_s: f32,
    pub quadros: u64,
    pub pedidos_por_s: f32,
    pub latencia_ms: f32,
    pub erro: Option<String>,
}

/// Taxa pedida pela interface (kbps; 0 = a do começo). O encoder troca no meio da live, sem reiniciar:
/// é o que deixa a live se ajustar à internet de quem transmite.
pub static TAXA_KBPS: AtomicU32 = AtomicU32::new(0);
/// Altura máxima pedida pela interface (0 = a escolhida). Com pouca banda, 720p fica bem melhor que 1080p quadriculado.
/// Mudou: a captura recomeça no tamanho novo (quem assiste recebe um quadro-chave e segue).
pub static ALTURA_LIVE: AtomicU32 = AtomicU32::new(0);

pub struct Quadro {
    pub dados: Vec<u8>,
    pub chave: bool,
    pub hevc: bool,
    pub ts_us: u64,
    pub largura: u32,
    pub altura: u32,
}

pub struct Captura {
    parar: Arc<AtomicBool>,
    pub info: Arc<Mutex<Info>>,
    fio: Option<thread::JoinHandle<()>>,
}

impl Captura {
    pub fn parar(mut self) {
        self.parar.store(true, Ordering::SeqCst);
        if let Some(f) = self.fio.take() {
            let _ = f.join();
        }
    }
}

pub fn iniciar(
    p: Pedido,
    pedir_chave: Arc<AtomicBool>,
    saida: Box<dyn FnMut(Quadro) + Send>,
) -> R<Captura> {
    let parar = Arc::new(AtomicBool::new(false));
    let info = Arc::new(Mutex::new(Info::default()));
    TAXA_KBPS.store(0, Ordering::Relaxed);
    ALTURA_LIVE.store(0, Ordering::Relaxed);
    let (tx, rx) = mpsc::channel::<R<()>>();
    let (p2, i2) = (parar.clone(), info.clone());
    let fio = thread::spawn(move || {
        if let Err(e) = rodar(p, p2, pedir_chave, i2.clone(), saida, &tx) {
            i2.lock().unwrap().erro = Some(e.clone());
            let _ = tx.send(Err(e));
        }
    });
    match rx.recv_timeout(Duration::from_secs(10)) {
        Ok(Ok(())) => Ok(Captura { parar, info, fio: Some(fio) }),
        Ok(Err(e)) => Err(e),
        Err(_) => {
            parar.store(true, Ordering::SeqCst); // senão a captura que demorou continuava rodando sozinha, sem ninguém para parar
            Err("a captura não respondeu".into())
        }
    }
}

/// Encaixa a fonte dentro do limite pedido, mantendo a proporção (lados pares).
fn encaixar(sw: u32, sh: u32, mw: u32, mh: u32) -> (u32, u32) {
    let mut e = 1.0f64;
    if mw > 0 && mh > 0 {
        e = f64::min(1.0, f64::min(mw as f64 / sw as f64, mh as f64 / sh as f64));
    }
    // encoders da placa costumam ir até 4K
    let area = sw as f64 * sh as f64 * e * e;
    let max = 3840.0 * 2160.0;
    if area > max {
        e *= (max / area).sqrt();
    }
    let w = ((sw as f64 * e) as u32).max(64) & !1;
    let h = ((sh as f64 * e) as u32).max(64) & !1;
    (w, h)
}

/// Escolhe a placa de vídeo de verdade (a com mais memória dedicada), e não um adaptador
/// virtual de monitor ou o "Microsoft Basic Render Driver".
fn escolher_placa() -> Option<(IDXGIAdapter1, String)> {
    unsafe {
        let fab: IDXGIFactory1 = CreateDXGIFactory1().ok()?;
        let mut melhor: Option<(IDXGIAdapter1, String, usize)> = None;
        let mut i = 0;
        while let Ok(a) = fab.EnumAdapters1(i) {
            i += 1;
            let Ok(d) = a.GetDesc1() else { continue };
            if d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
                continue;
            }
            let nome = String::from_utf16_lossy(&d.Description).trim_end_matches('\0').to_string();
            if melhor.as_ref().map_or(true, |m| d.DedicatedVideoMemory > m.2) {
                melhor = Some((a, nome, d.DedicatedVideoMemory));
            }
        }
        melhor.map(|(a, n, _)| (a, n))
    }
}

fn criar_d3d() -> R<(ID3D11Device, ID3D11DeviceContext, String)> {
    let mut dev = None;
    let mut ctx = None;
    let placa = escolher_placa();
    let nome = placa.as_ref().map(|p| p.1.clone()).unwrap_or_else(|| "padrão".into());
    let adaptador: Option<IDXGIAdapter> = placa.and_then(|p| p.0.cast().ok());
    let tipo = if adaptador.is_some() { D3D_DRIVER_TYPE_UNKNOWN } else { D3D_DRIVER_TYPE_HARDWARE };
    unsafe {
        D3D11CreateDevice(
            adaptador.as_ref(),
            tipo,
            HMODULE::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT,
            None,
            D3D11_SDK_VERSION,
            Some(&mut dev),
            None,
            Some(&mut ctx),
        )
        .ctx("D3D11CreateDevice")?;
    }
    let dev = dev.ok_or("sem dispositivo D3D11")?;
    prioridade_na_placa(&dev);
    let mt: ID3D11Multithread = dev.cast().ctx("ID3D11Multithread")?;
    unsafe {
        let _ = mt.SetMultithreadProtected(true);
    }
    Ok((dev, ctx.ok_or("sem contexto D3D11")?, nome))
}

#[link(name = "gdi32")]
extern "system" {
    fn D3DKMTSetProcessSchedulingPriorityClass(processo: *mut std::ffi::c_void, classe: i32) -> i32;
}

/// Com o jogo em primeiro plano, o Windows dá a placa de vídeo para ele, e a conversão e a codificação da live
/// ficavam na fila: a live caía para ~24 qps até sair do jogo (09/12, confirmado pelos amigos). Como o OBS, pede
/// prioridade maior na placa para este processo (é pouco trabalho: não tira quadros do jogo).
fn prioridade_na_placa(dev: &ID3D11Device) {
    static FEITO: std::sync::Once = std::sync::Once::new();
    let dev = dev.clone();
    FEITO.call_once(move || unsafe {
        // 4 = alta; sem permissão, 3 = acima do normal (5, tempo real, só como administrador)
        let processo = -1isize as *mut std::ffi::c_void;
        let classe = [4, 3].into_iter().find(|&c| D3DKMTSetProcessSchedulingPriorityClass(processo, c) == 0);
        let fila = dev.cast::<IDXGIDevice>().map(|d| d.SetGPUThreadPriority(7).is_ok()).unwrap_or(false);
        crate::sistema::registrar("info", &format!("live: prioridade na placa {}, fila {}", match classe { Some(4) => "alta", Some(_) => "acima do normal", None => "normal (negada)" }, if fila { "alta" } else { "normal" }));
    });
}

fn criar_item(fonte: &str) -> R<GraphicsCaptureItem> {
    let interop = windows::core::factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>().ctx("interop")?;
    unsafe {
        if let Some(m) = fonte.strip_prefix("m:") {
            let h = HMONITOR(m.parse::<isize>().map_err(|_| "tela inválida")? as *mut _);
            interop.CreateForMonitor(h).ctx("CreateForMonitor")
        } else if let Some(j) = fonte.strip_prefix("j:") {
            let h = HWND(j.parse::<isize>().map_err(|_| "janela inválida")? as *mut _);
            interop.CreateForWindow(h).ctx("CreateForWindow (a janela fechou?)")
        } else {
            Err("fonte inválida".into())
        }
    }
}

fn criar_textura(dev: &ID3D11Device, w: u32, h: u32, fmt: DXGI_FORMAT, bind: i32) -> R<ID3D11Texture2D> {
    let desc = D3D11_TEXTURE2D_DESC {
        Width: w,
        Height: h,
        MipLevels: 1,
        ArraySize: 1,
        Format: fmt,
        SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
        Usage: D3D11_USAGE_DEFAULT,
        BindFlags: bind as u32,
        CPUAccessFlags: 0,
        MiscFlags: 0,
    };
    let mut t = None;
    unsafe { dev.CreateTexture2D(&desc, None, Some(&mut t)).ctx("CreateTexture2D")? };
    t.ok_or_else(|| "textura".into())
}

fn var_u32(v: u32) -> VARIANT {
    VARIANT { Anonymous: VARIANT_0 { Anonymous: ManuallyDrop::new(VARIANT_0_0 { vt: VT_UI4, wReserved1: 0, wReserved2: 0, wReserved3: 0, Anonymous: VARIANT_0_0_0 { ulVal: v } }) } }
}
fn var_bool(v: bool) -> VARIANT {
    VARIANT { Anonymous: VARIANT_0 { Anonymous: ManuallyDrop::new(VARIANT_0_0 { vt: VT_BOOL, wReserved1: 0, wReserved2: 0, wReserved3: 0, Anonymous: VARIANT_0_0_0 { boolVal: windows::Win32::Foundation::VARIANT_BOOL(if v { -1 } else { 0 }) } }) } }
}

fn definir(api: &ICodecAPI, chave: &windows::core::GUID, valor: VARIANT) {
    unsafe {
        let _ = api.SetValue(chave, &valor);
    }
}

/// Desliga o encoder da placa do jeito certo quando sai de escopo (fim da live, troca de opção ou erro).
/// O encoder é assíncrono e tem threads próprias: sem o Shutdown, elas continuam trabalhando depois
/// que ele é solto e corrompem a memória do app (o app fechava sozinho ao parar ou reiniciar a live).
struct DesligaEncoder(IMFTransform);
impl Drop for DesligaEncoder {
    fn drop(&mut self) {
        unsafe {
            let _ = self.0.ProcessMessage(MFT_MESSAGE_NOTIFY_END_OF_STREAM, 0);
            let _ = self.0.ProcessMessage(MFT_MESSAGE_NOTIFY_END_STREAMING, 0);
            let _ = self.0.ProcessMessage(MFT_MESSAGE_COMMAND_FLUSH, 0);
            if let Ok(s) = self.0.cast::<IMFShutdown>() {
                let _ = s.Shutdown();
            }
        }
    }
}

/// HEVC gasta menos para a mesma imagem: a taxa pedida (pensada em H.264) vira esta porcentagem.
const FATOR_HEVC: u32 = 75;
fn taxa_codec(kbps: u32, hevc: bool) -> u32 {
    if hevc { kbps * FATOR_HEVC / 100 } else { kbps }
}

/// Procura o encoder da placa (HEVC se pedido, senão ou se falhar, H.264) e o configura para baixa latência.
/// Devolve também se ficou em HEVC.
unsafe fn criar_encoder(dev: &ID3D11Device, w: u32, h: u32, fps: u32, mbps: u32, hevc: bool) -> R<(IMFTransform, ICodecAPI, String, bool)> {
    let mut erro = String::new();
    for codec in if hevc { &[true, false][..] } else { &[false][..] } {
        match criar_encoder_de(dev, w, h, fps, mbps, *codec) {
            Ok((t, api, nome)) => return Ok((t, api, nome, *codec)),
            Err(e) => erro = e,
        }
    }
    Err(erro)
}

unsafe fn criar_encoder_de(dev: &ID3D11Device, w: u32, h: u32, fps: u32, mbps: u32, hevc: bool) -> R<(IMFTransform, ICodecAPI, String)> {
    let sub = if hevc { MFVideoFormat_HEVC } else { MFVideoFormat_H264 };
    let entrada = MFT_REGISTER_TYPE_INFO { guidMajorType: MFMediaType_Video, guidSubtype: MFVideoFormat_NV12 };
    let saida = MFT_REGISTER_TYPE_INFO { guidMajorType: MFMediaType_Video, guidSubtype: sub };
    let mut lista: *mut Option<IMFActivate> = std::ptr::null_mut();
    let mut n = 0u32;
    MFTEnumEx(
        MFT_CATEGORY_VIDEO_ENCODER,
        MFT_ENUM_FLAG_HARDWARE | MFT_ENUM_FLAG_SORTANDFILTER,
        Some(&entrada),
        Some(&saida),
        &mut lista,
        &mut n,
    )
    .ctx("MFTEnumEx")?;
    if n == 0 {
        return Err(format!("nenhum codificador {} na placa de vídeo", if hevc { "HEVC" } else { "H.264" }));
    }
    let ativadores: Vec<IMFActivate> = std::slice::from_raw_parts(lista, n as usize).iter().flatten().cloned().collect();
    CoTaskMemFree(Some(lista as *const _));

    let mut ultimo_erro = String::new();
    for a in ativadores {
        let mut nome = String::from("encoder da placa");
        let mut p = PWSTR::null();
        let mut len = 0u32;
        if a.GetAllocatedString(&MFT_FRIENDLY_NAME_Attribute, &mut p, &mut len).is_ok() {
            nome = p.to_string().unwrap_or_default();
            CoTaskMemFree(Some(p.0 as *const _));
        }
        match configurar_encoder(&a, dev, w, h, fps, mbps, hevc) {
            Ok((t, api)) => return Ok((t, api, nome)),
            Err(e) => {
                let _ = a.ShutdownObject(); // este não serviu: desliga antes de tentar o próximo
                ultimo_erro = format!("{nome}: {e}");
            }
        }
    }
    Err(ultimo_erro)
}

unsafe fn configurar_encoder(a: &IMFActivate, dev: &ID3D11Device, w: u32, h: u32, fps: u32, mbps: u32, hevc: bool) -> R<(IMFTransform, ICodecAPI)> {
    let bps = taxa_codec(mbps * 1000, hevc) * 1000;
    let t: IMFTransform = a.ActivateObject().ctx("ActivateObject")?;
    let attrs = t.GetAttributes().ctx("GetAttributes")?;
    attrs.SetUINT32(&MF_TRANSFORM_ASYNC_UNLOCK, 1).ctx("ASYNC_UNLOCK")?;
    let _ = attrs.SetUINT32(&MF_LOW_LATENCY, 1);

    let mut token = 0u32;
    let mut mgr: Option<IMFDXGIDeviceManager> = None;
    MFCreateDXGIDeviceManager(&mut token, &mut mgr).ctx("MFCreateDXGIDeviceManager")?;
    let mgr = mgr.ok_or("sem device manager")?;
    mgr.ResetDevice(dev, token).ctx("ResetDevice")?;
    t.ProcessMessage(MFT_MESSAGE_SET_D3D_MANAGER, mgr.as_raw() as usize).ctx("SET_D3D_MANAGER")?;

    let api: ICodecAPI = t.cast().ctx("ICodecAPI")?;
    // taxa variável com teto: tela parada gasta pouco; movimento sobe até o teto (economiza banda)
    definir(&api, &CODECAPI_AVEncCommonRateControlMode, var_u32(eAVEncCommonRateControlMode_PeakConstrainedVBR.0 as u32));
    definir(&api, &CODECAPI_AVEncCommonMeanBitRate, var_u32(bps / 10 * 9));
    definir(&api, &CODECAPI_AVEncCommonMaxBitRate, var_u32(bps));
    definir(&api, &CODECAPI_AVLowLatencyMode, var_bool(true));
    definir(&api, &CODECAPI_AVEncMPVDefaultBPictureCount, var_u32(0u32));
    definir(&api, &CODECAPI_AVEncMPVGOPSize, var_u32(fps * 4));
    // qualidade (100): com 0 a imagem ficava quadriculada em movimento; com 50 (meio-termo) ainda pixelava (09/12).
    // Na placa de vídeo o custo extra é pequeno (1080p60 sem perder quadro na RX 6750 XT)
    definir(&api, &CODECAPI_AVEncCommonQualityVsSpeed, var_u32(100));

    let tam = ((w as u64) << 32) | h as u64;
    let taxa = ((fps as u64) << 32) | 1;
    let out = MFCreateMediaType().ctx("MFCreateMediaType")?;
    out.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video).ctx("out major")?;
    out.SetGUID(&MF_MT_SUBTYPE, if hevc { &MFVideoFormat_HEVC } else { &MFVideoFormat_H264 }).ctx("out sub")?;
    out.SetUINT32(&MF_MT_AVG_BITRATE, bps).ctx("out bitrate")?;
    out.SetUINT64(&MF_MT_FRAME_SIZE, tam).ctx("out size")?;
    out.SetUINT64(&MF_MT_FRAME_RATE, taxa).ctx("out rate")?;
    out.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, (1u64 << 32) | 1).ctx("out par")?;
    out.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32).ctx("out interlace")?;
    let perfil = if hevc { eAVEncH265VProfile_Main_420_8.0 as u32 } else { eAVEncH264VProfile_High.0 as u32 };
    out.SetUINT32(&MF_MT_MPEG2_PROFILE, perfil).ctx("out profile")?;
    let _ = out.SetUINT32(&MF_MT_YUV_MATRIX, MFVideoTransferMatrix_BT709.0 as u32);
    let _ = out.SetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_16_235.0 as u32);
    t.SetOutputType(0, &out, 0).ctx("SetOutputType")?;

    let inp = MFCreateMediaType().ctx("MFCreateMediaType")?;
    inp.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video).ctx("in major")?;
    inp.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_NV12).ctx("in sub")?;
    inp.SetUINT64(&MF_MT_FRAME_SIZE, tam).ctx("in size")?;
    inp.SetUINT64(&MF_MT_FRAME_RATE, taxa).ctx("in rate")?;
    inp.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, (1u64 << 32) | 1).ctx("in par")?;
    inp.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32).ctx("in interlace")?;
    t.SetInputType(0, &inp, 0).ctx("SetInputType")?;

    t.ProcessMessage(MFT_MESSAGE_COMMAND_FLUSH, 0).ctx("FLUSH")?;
    t.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0).ctx("BEGIN_STREAMING")?;
    t.ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0).ctx("START_OF_STREAM")?;
    Ok((t, api))
}

/// Encontra os NALs (Annex B) e devolve (tipo, início) de cada um. H.264: 5 = quadro-chave, 7 = SPS.
/// HEVC: o tipo é traduzido para os mesmos números (19-21 = quadro-chave -> 5; 32 = VPS, o começo do cabeçalho -> 7).
fn nals(d: &[u8], hevc: bool) -> Vec<(u8, usize)> {
    let mut v = Vec::new();
    let mut i = 0;
    while i + 3 < d.len() {
        if d[i] == 0 && d[i + 1] == 0 && d[i + 2] == 1 {
            let t = if hevc {
                match (d[i + 3] >> 1) & 0x3f {
                    19..=21 => 5,
                    32 => 7,
                    t => 64 + t, // os outros não interessam (fora da faixa do H.264)
                }
            } else {
                d[i + 3] & 0x1f
            };
            v.push((t, if i > 0 && d[i - 1] == 0 { i - 1 } else { i }));
            i += 3;
        } else {
            i += 1;
        }
    }
    v
}

fn rodar(
    p: Pedido,
    parar: Arc<AtomicBool>,
    pedir_chave: Arc<AtomicBool>,
    info: Arc<Mutex<Info>>,
    mut saida: Box<dyn FnMut(Quadro) + Send>,
    pronto: &mpsc::Sender<R<()>>,
) -> R<()> {
    unsafe {
        let _ = RoInitialize(RO_INIT_MULTITHREADED);
        MFStartup(MF_VERSION, MFSTARTUP_FULL).ctx("MFStartup")?;
        // Windows 11 ignora o timeBeginPeriod de quem está coberto (jogo maximizado na frente, mouse em cima dele):
        // o relógio volta a 15,6 ms e o ritmo de 60 qps vira 32 (registro de 12/12: "fora de foco ... codifica 32").
        // Desligar o "ignorar resolução" e o modo eficiência devolve o relógio de 1 ms com o RVC! escondido.
        use windows::Win32::System::Threading::*;
        let estado = PROCESS_POWER_THROTTLING_STATE {
            Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION,
            ControlMask: PROCESS_POWER_THROTTLING_EXECUTION_SPEED | PROCESS_POWER_THROTTLING_IGNORE_TIMER_RESOLUTION,
            StateMask: 0,
        };
        let r = SetProcessInformation(GetCurrentProcess(), ProcessPowerThrottling, &estado as *const _ as *const _, std::mem::size_of_val(&estado) as u32);
        crate::sistema::registrar("info", &format!("live: relógio fino com a janela coberta {}", if r.is_ok() { "ligado" } else { "negado" }));
        let _ = timeBeginPeriod(1);
    }
    // a janela capturada mudou de tamanho: recomeça no tamanho novo (quem assiste recebe um quadro-chave e segue)
    // se o encoder recusar o tamanho novo (AMD: "SetOutputType", registro de 13/12), segue no último tamanho que funcionou
    let mut ultimo_ok: Option<(u32, u32)> = None;
    let mut forcar: Option<(u32, u32)> = None;
    let resultado = loop {
        match rodar_dentro(p.clone(), &parar, &pedir_chave, &info, &mut saida, pronto, forcar, &mut ultimo_ok) {
            Err(e) if e == MUDOU_TAMANHO => forcar = None,
            Err(e) if forcar.is_none() && ultimo_ok.is_some() && e != FONTE_FECHOU && !parar.load(Ordering::SeqCst) => {
                crate::sistema::registrar("aviso", &format!("live: recomeço falhou ({e}), seguindo no tamanho anterior"));
                forcar = ultimo_ok;
            }
            r => break r,
        }
    };
    unsafe {
        let _ = timeEndPeriod(1);
        let _ = MFShutdown();
    }
    resultado
}

const MUDOU_TAMANHO: &str = "a fonte mudou de tamanho";
/// A janela transmitida fechou (ou a tela sumiu): a live acaba, em vez de ficar num quadro parado.
pub const FONTE_FECHOU: &str = "a janela transmitida fechou";

fn rodar_dentro(
    p: Pedido,
    parar: &AtomicBool,
    pedir_chave: &AtomicBool,
    info: &Mutex<Info>,
    saida: &mut Box<dyn FnMut(Quadro) + Send>,
    pronto: &mpsc::Sender<R<()>>,
    forcar: Option<(u32, u32)>,
    ultimo_ok: &mut Option<(u32, u32)>,
) -> R<()> {
    let fps = p.fps.clamp(1, 240);
    let (dev, ctx, placa) = criar_d3d()?;
    let item = criar_item(&p.fonte)?;
    let tam = item.Size().ctx("tamanho da fonte")?;
    let (sw, sh) = (tam.Width.max(2) as u32, tam.Height.max(2) as u32);
    let (w, h) = encaixar(sw, sh, p.largura_max, p.altura_max);
    let corte = ALTURA_LIVE.load(Ordering::Relaxed);
    let (w, h) = if corte >= 360 && corte < h { (((w as u64 * corte as u64 / h as u64) as u32).max(64) & !1, corte & !1) } else { (w, h) };
    let (w, h) = forcar.unwrap_or((w, h));
    if ultimo_ok.is_some() {
        crate::sistema::registrar("info", &format!("live: recomeçando em {w}x{h} (fonte {sw}x{sh})"));
    }

    // último quadro capturado (cópia nossa, BGRA, tamanho da fonte)
    let copia = criar_textura(&dev, sw, sh, DXGI_FORMAT_B8G8R8A8_UNORM, D3D11_BIND_RENDER_TARGET.0 | D3D11_BIND_SHADER_RESOURCE.0)?;
    let tem_quadro = Arc::new(AtomicBool::new(false));
    let capturados = Arc::new(AtomicU64::new(0));
    // tamanho real do conteúdo (largura << 32 | altura); diferente do inicial = a janela foi redimensionada
    let tam_inicial = ((sw as u64) << 32) | sh as u64;
    let tam_atual = Arc::new(AtomicU64::new(tam_inicial));

    // ---- Windows Graphics Capture
    let dxgi: IDXGIDevice = dev.cast().ctx("IDXGIDevice")?;
    let rtdev: IDirect3DDevice = unsafe { CreateDirect3D11DeviceFromDXGIDevice(&dxgi).ctx("WinRT device")? }
        .cast()
        .ctx("IDirect3DDevice")?;
    let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(&rtdev, DirectXPixelFormat::B8G8R8A8UIntNormalized, 2, tam)
        .ctx("CreateFreeThreaded")?;
    let sessao = pool.CreateCaptureSession(&item).ctx("CreateCaptureSession")?;
    let fechou = Arc::new(AtomicBool::new(false));
    {
        let f = fechou.clone();
        let _ = item.Closed(&TypedEventHandler::<GraphicsCaptureItem, IInspectable>::new(move |_, _| {
            f.store(true, Ordering::SeqCst);
            Ok(())
        }));
    }
    let _ = sessao.SetIsBorderRequired(false); // tira a borda amarela (Windows 11)
    let _ = sessao.SetIsCursorCaptureEnabled(true);
    {
        let alvo = Enviavel((ctx.clone(), copia.clone()));
        let tq = tem_quadro.clone();
        let cap = capturados.clone();
        let ta = tam_atual.clone();
        pool.FrameArrived(&TypedEventHandler::<Direct3D11CaptureFramePool, IInspectable>::new(move |pool, _| {
            let alvo = &alvo;
            if let Some(pool) = pool.as_ref() {
                let quadro = pool.TryGetNextFrame()?;
                let cs = quadro.ContentSize()?;
                if cs.Width >= 64 && cs.Height >= 64 {
                    let novo = ((cs.Width as u64) << 32) | cs.Height as u64;
                    ta.store(novo, Ordering::Relaxed);
                    if novo != tam_inicial {
                        return Ok(()); // tamanho novo: guarda o último quadro bom até recomeçar
                    }
                }
                let acesso: IDirect3DDxgiInterfaceAccess = quadro.Surface()?.cast()?;
                let tex: ID3D11Texture2D = unsafe { acesso.GetInterface()? };
                unsafe { alvo.0 .0.CopyResource(&alvo.0 .1, &tex) };
                tq.store(true, Ordering::Release);
                cap.fetch_add(1, Ordering::Relaxed);
            }
            Ok(())
        }))
        .ctx("FrameArrived")?;
    }
    sessao.StartCapture().ctx("StartCapture")?;

    // ---- conversão BGRA -> NV12 (e escala) na placa
    let vdev: ID3D11VideoDevice = dev.cast().ctx("ID3D11VideoDevice")?;
    let vctx: ID3D11VideoContext = ctx.cast().ctx("ID3D11VideoContext")?;
    let taxa = DXGI_RATIONAL { Numerator: fps, Denominator: 1 };
    let cdesc = D3D11_VIDEO_PROCESSOR_CONTENT_DESC {
        InputFrameFormat: D3D11_VIDEO_FRAME_FORMAT_PROGRESSIVE,
        InputFrameRate: taxa,
        InputWidth: sw,
        InputHeight: sh,
        OutputFrameRate: taxa,
        OutputWidth: w,
        OutputHeight: h,
        Usage: D3D11_VIDEO_USAGE_OPTIMAL_SPEED,
    };
    let (venum, vp, vista_entrada) = unsafe {
        let venum = vdev.CreateVideoProcessorEnumerator(&cdesc).ctx("VideoProcessorEnumerator")?;
        let vp = vdev.CreateVideoProcessor(&venum, 0).ctx("VideoProcessor")?;
        vctx.VideoProcessorSetStreamFrameFormat(&vp, 0, D3D11_VIDEO_FRAME_FORMAT_PROGRESSIVE);
        vctx.VideoProcessorSetStreamAutoProcessingMode(&vp, 0, false);
        // entrada RGB 0-255; saída YCbCr BT.709 16-235
        vctx.VideoProcessorSetStreamColorSpace(&vp, 0, &D3D11_VIDEO_PROCESSOR_COLOR_SPACE { _bitfield: 0 });
        vctx.VideoProcessorSetOutputColorSpace(&vp, &D3D11_VIDEO_PROCESSOR_COLOR_SPACE { _bitfield: 4 | 16 });
        let vdesc = D3D11_VIDEO_PROCESSOR_INPUT_VIEW_DESC {
            FourCC: 0,
            ViewDimension: D3D11_VPIV_DIMENSION_TEXTURE2D,
            Anonymous: D3D11_VIDEO_PROCESSOR_INPUT_VIEW_DESC_0 { Texture2D: D3D11_TEX2D_VPIV { MipSlice: 0, ArraySlice: 0 } },
        };
        let mut ve = None;
        vdev.CreateVideoProcessorInputView(&copia, &venum, &vdesc, Some(&mut ve)).ctx("InputView")?;
        (venum, vp, ve.ok_or("sem input view")?)
    };
    // várias texturas NV12, porque o encoder pode segurar algumas enquanto trabalha
    let mut anel = Vec::new();
    for _ in 0..6 {
        let t = criar_textura(&dev, w, h, DXGI_FORMAT_NV12, D3D11_BIND_RENDER_TARGET.0)?;
        let odesc = D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC {
            ViewDimension: D3D11_VPOV_DIMENSION_TEXTURE2D,
            Anonymous: D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC_0 { Texture2D: D3D11_TEX2D_VPOV { MipSlice: 0 } },
        };
        let mut vo = None;
        unsafe { vdev.CreateVideoProcessorOutputView(&t, &venum, &odesc, Some(&mut vo)).ctx("OutputView")? };
        anel.push((t, vo.ok_or("sem output view")?));
    }

    // ---- encoder
    let (enc, api, nome, hevc) = unsafe { criar_encoder(&dev, w, h, fps, p.mbps.max(1), p.hevc)? };
    *ultimo_ok = Some((w, h));
    let gerador: IMFMediaEventGenerator = enc.cast().ctx("IMFMediaEventGenerator")?;
    let _desliga = DesligaEncoder(enc.clone());
    let fornece_amostra = unsafe {
        enc.GetOutputStreamInfo(0)
            .map(|i| i.dwFlags & (MFT_OUTPUT_STREAM_PROVIDES_SAMPLES.0 as u32 | MFT_OUTPUT_STREAM_CAN_PROVIDE_SAMPLES.0 as u32) != 0)
            .unwrap_or(true)
    };
    {
        let mut i = info.lock().unwrap();
        *i = Info { largura: w, altura: h, fps, encoder: nome, hevc, placa: placa.clone(), ..Default::default() };
    }
    let _ = pronto.send(Ok(()));

    // ---- laço: o encoder pede entrada, damos o último quadro no ritmo pedido
    let intervalo = Duration::from_secs_f64(1.0 / fps as f64);
    let duracao_100ns = 10_000_000u64 / fps as u64;
    let mut pedidos = 0u32;
    let mut proximo = Instant::now();
    let mut n_entrada = 0u64;
    let mut i_anel = 0usize;
    let mut cabecalho: Option<Vec<u8>> = None; // SPS+PPS, para repetir antes de quadros-chave
    let mut janela = (Instant::now(), 0u64, 0u64, capturados.load(Ordering::Relaxed));
    let mut diag = (0u32, 0f32, 0u32); // pedidos, soma latencia, n
    let mut entradas: std::collections::VecDeque<Instant> = Default::default();
    // recomeço (janela mudou de tamanho, altura nova): segue com a taxa já ajustada (o laço aplica no 1º quadro)
    let mut taxa_atual = p.mbps.max(1) * 1000;
    if TAXA_KBPS.load(Ordering::Relaxed) == 0 {
        TAXA_KBPS.store(taxa_atual, Ordering::Relaxed);
    }

    let mut redim: Option<(u64, Instant)> = None;
    // quadro-chave forçado no máximo a cada 2 s: cada pedido (alguém entrou, perdeu um quadro, ficou para trás)
    // forçava um para todos; com várias pessoas virava uma cascata de quadros enormes e quadriculados (registro de 07/12)
    let mut ultima_chave: Option<Instant> = None;
    // janela: confere também se ela ainda existe (o aviso de "fechou" do Windows nem sempre chega)
    let janela_h = p.fonte.strip_prefix("j:").and_then(|j| j.parse::<isize>().ok());
    let mut conferiu = Instant::now();
    while !parar.load(Ordering::SeqCst) {
        if let Some(h) = janela_h {
            if conferiu.elapsed() >= Duration::from_millis(500) {
                conferiu = Instant::now();
                if !unsafe { windows::Win32::UI::WindowsAndMessaging::IsWindow(Some(HWND(h as *mut _))) }.as_bool() {
                    fechou.store(true, Ordering::SeqCst);
                }
            }
        }
        if fechou.load(Ordering::SeqCst) {
            let _ = sessao.Close();
            let _ = pool.Close();
            return Err(FONTE_FECHOU.into());
        }
        // a interface pediu outra altura (banda mudou): recomeça no tamanho novo
        if ALTURA_LIVE.load(Ordering::Relaxed) != corte {
            return Err(MUDOU_TAMANHO.into());
        }
        // janela redimensionada: espera parar de mexer (~0,3 s) e recomeça
        let agora_tam = tam_atual.load(Ordering::Relaxed);
        if agora_tam != tam_inicial {
            match redim {
                Some((t, desde)) if t == agora_tam => {
                    if desde.elapsed() >= Duration::from_millis(300) {
                        return Err(MUDOU_TAMANHO.into());
                    }
                }
                _ => redim = Some((agora_tam, Instant::now())),
            }
        } else {
            redim = None;
        }
        // eventos do encoder (sem bloquear)
        loop {
            let ev = match unsafe { gerador.GetEvent(MF_EVENT_FLAG_NO_WAIT) } {
                Ok(ev) => ev,
                Err(e) if e.code() == MF_E_NO_EVENTS_AVAILABLE => break,
                Err(e) => return Err(format!("GetEvent: {e}")),
            };
            let tipo = unsafe { ev.GetType().ctx("GetType")? };
            if tipo == METransformNeedInput.0 as u32 {
                pedidos += 1;
                diag.0 += 1;
            } else if tipo == METransformHaveOutput.0 as u32 {
                let mut buf = [MFT_OUTPUT_DATA_BUFFER {
                    dwStreamID: 0,
                    pSample: ManuallyDrop::new(None),
                    dwStatus: 0,
                    pEvents: ManuallyDrop::new(None),
                }];
                if !fornece_amostra {
                    return Err("encoder exige amostra de saída (não suportado ainda)".into());
                }
                let mut status = 0u32;
                let r = unsafe { enc.ProcessOutput(0, &mut buf, &mut status) };
                let amostra = unsafe { ManuallyDrop::take(&mut buf[0].pSample) };
                unsafe { drop(ManuallyDrop::take(&mut buf[0].pEvents)) };
                match r {
                    Ok(()) => {}
                    Err(e) if e.code() == MF_E_TRANSFORM_STREAM_CHANGE => {
                        unsafe {
                            if let Ok(t) = enc.GetOutputAvailableType(0, 0) {
                                let _ = enc.SetOutputType(0, &t, 0);
                            }
                        }
                        continue;
                    }
                    Err(e) => return Err(format!("ProcessOutput: {e}")),
                }
                let Some(amostra) = amostra else { continue };
                let (dados, chave, ts) = unsafe {
                    let b = amostra.ConvertToContiguousBuffer().ctx("buffer")?;
                    let mut ptr = std::ptr::null_mut();
                    let mut len = 0u32;
                    b.Lock(&mut ptr, None, Some(&mut len)).ctx("Lock")?;
                    let d = std::slice::from_raw_parts(ptr, len as usize).to_vec();
                    let _ = b.Unlock();
                    let chave = amostra.GetUINT32(&MFSampleExtension_CleanPoint).unwrap_or(0) != 0;
                    let ts = amostra.GetSampleTime().unwrap_or(0).max(0) as u64 / 10;
                    (d, chave, ts)
                };
                let lista = nals(&dados, hevc);
                let chave = chave || lista.iter().any(|(t, _)| *t == 5);
                let mut dados = dados;
                if let Some(pos) = lista.iter().find(|(t, _)| *t == 5).map(|(_, p)| *p) {
                    if lista.iter().any(|(t, _)| *t == 7) {
                        cabecalho = Some(dados[..pos].to_vec());
                    } else if let Some(c) = &cabecalho {
                        let mut novo = c.clone();
                        novo.extend_from_slice(&dados);
                        dados = novo;
                    }
                }
                if chave {
                    ultima_chave = Some(Instant::now());
                }
                janela.1 += 1;
                if let Some(t) = entradas.pop_front() { diag.1 += t.elapsed().as_secs_f32() * 1000.0; diag.2 += 1; }
                janela.2 += dados.len() as u64;
                saida(Quadro { dados, chave, hevc, ts_us: ts, largura: w, altura: h });
            }
        }

        // estatística a cada segundo
        let agora = Instant::now();
        let dt = agora.duration_since(janela.0).as_secs_f32();
        if dt >= 1.0 {
            let cap = capturados.load(Ordering::Relaxed);
            let mut i = info.lock().unwrap();
            i.fps_medido = janela.1 as f32 / dt;
            i.mbps_medido = janela.2 as f32 * 8.0 / dt / 1e6;
            i.capturados_por_s = (cap - janela.3) as f32 / dt;
            i.quadros += janela.1;
            i.pedidos_por_s = diag.0 as f32 / dt;
            i.latencia_ms = if diag.2 > 0 { diag.1 / diag.2 as f32 } else { 0.0 };
            diag = (0, 0.0, 0);
            janela = (agora, 0, 0, cap);
        }

        // hora de entregar um quadro?
        if pedidos > 0 && tem_quadro.load(Ordering::Acquire) && agora >= proximo {
            if ultima_chave.is_none_or(|t| t.elapsed() >= Duration::from_millis(2000)) && pedir_chave.swap(false, Ordering::SeqCst) {
                definir(&api, &CODECAPI_AVEncVideoForceKeyFrame, var_u32(1u32));
                ultima_chave = Some(Instant::now());
            }
            let alvo = TAXA_KBPS.load(Ordering::Relaxed);
            if alvo != 0 && alvo != taxa_atual {
                let bps = taxa_codec(alvo, hevc) * 1000;
                definir(&api, &CODECAPI_AVEncCommonMeanBitRate, var_u32(bps / 10 * 9));
                definir(&api, &CODECAPI_AVEncCommonMaxBitRate, var_u32(bps));
                taxa_atual = alvo;
            }
            let (tex, vista_saida) = &anel[i_anel];
            i_anel = (i_anel + 1) % anel.len();
            unsafe {
                let mut fluxo: D3D11_VIDEO_PROCESSOR_STREAM = std::mem::zeroed();
                fluxo.Enable = true.into();
                fluxo.pInputSurface = ManuallyDrop::new(Some(vista_entrada.clone()));
                // passa o próprio `fluxo` (uma cópia com clone() nunca era liberada: vazava uma referência por quadro)
                let r = vctx.VideoProcessorBlt(&vp, vista_saida, 0, std::slice::from_ref(&fluxo));
                ManuallyDrop::drop(&mut fluxo.pInputSurface);
                r.ctx("VideoProcessorBlt")?;

                let buf = MFCreateDXGISurfaceBuffer(&ID3D11Texture2D::IID, tex, 0, false).ctx("SurfaceBuffer")?;
                if let Ok(b2) = buf.cast::<IMF2DBuffer>() {
                    if let Ok(l) = b2.GetContiguousLength() {
                        let _ = buf.SetCurrentLength(l);
                    }
                }
                let amostra = MFCreateSample().ctx("MFCreateSample")?;
                amostra.AddBuffer(&buf).ctx("AddBuffer")?;
                amostra.SetSampleTime((n_entrada * duracao_100ns) as i64).ctx("SampleTime")?;
                amostra.SetSampleDuration(duracao_100ns as i64).ctx("SampleDuration")?;
                enc.ProcessInput(0, &amostra, 0).ctx("ProcessInput")?;
                entradas.push_back(Instant::now());
            }
            n_entrada += 1;
            pedidos -= 1;
            proximo += intervalo;
            // a placa demorou para pedir o próximo (jogo ocupando a placa): até 4 quadros de atraso, recupera mandando
            // os seguintes sem esperar (antes, com 2, já pulava, e a live ficava em 56 a 58 qps)
            if agora > proximo + intervalo * 4 {
                // atrasou demais: recomeça o ritmo, e o relógio da live anda junto com o tempo real
                // (quem assiste conta os quadros por esse relógio: assim o que faltou aparece, e só isso)
                n_entrada += (agora.duration_since(proximo).as_secs_f64() / intervalo.as_secs_f64()) as u64;
                proximo = agora + intervalo;
            }
        } else {
            let espera = proximo.saturating_duration_since(Instant::now()).min(Duration::from_millis(1));
            thread::sleep(if espera.is_zero() { Duration::from_micros(500) } else { espera });
        }
    }

    // Ordem de desligar: primeiro a captura (para de chegar quadro), depois o encoder.
    // O encoder da placa é assíncrono e tem threads próprias: sem o Shutdown ele continua
    // trabalhando depois de solto e corrompe a memória do app (o app fechava ao parar a live).
    // (o encoder é desligado pelo `_desliga`, que também roda se sair antes por erro)
    let _ = sessao.Close();
    let _ = pool.Close();
    drop(venum);
    Ok(())
}
