//! Som da live comprimido em AAC (encoder do próprio Windows): 160 kbps no lugar do PCM de 1,5 Mbps,
//! para cada pessoa que assiste. Com 5 assistindo, sobram ~7 Mbps do upload para a imagem.
use std::mem::ManuallyDrop;
use std::sync::atomic::AtomicBool;

use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

/// A interface liga quando todo mundo da sala tem versão que toca AAC (versão antiga ouviria chiado).
pub static LIGADO: AtomicBool = AtomicBool::new(false);

pub struct Aac {
    t: IMFTransform,
    tam_saida: u32,
    /// amostras já entregues (o encoder exige o tempo de cada bloco)
    amostras: u64,
}
unsafe impl Send for Aac {}

impl Aac {
    pub fn novo() -> Result<Aac, String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            MFStartup(MF_VERSION, MFSTARTUP_LITE).map_err(|e| format!("MFStartup: {e}"))?;
            let t: IMFTransform = windows::Win32::System::Com::CoCreateInstance(&AACMFTEncoder, None, windows::Win32::System::Com::CLSCTX_INPROC_SERVER)
                .map_err(|e| format!("encoder AAC: {e}"))?;
            let tipo = |aac: bool| -> windows::core::Result<IMFMediaType> {
                let m = MFCreateMediaType()?;
                m.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Audio)?;
                m.SetGUID(&MF_MT_SUBTYPE, if aac { &MFAudioFormat_AAC } else { &MFAudioFormat_PCM })?;
                m.SetUINT32(&MF_MT_AUDIO_BITS_PER_SAMPLE, 16)?;
                m.SetUINT32(&MF_MT_AUDIO_SAMPLES_PER_SECOND, 48000)?;
                m.SetUINT32(&MF_MT_AUDIO_NUM_CHANNELS, 2)?;
                if aac {
                    m.SetUINT32(&MF_MT_AUDIO_AVG_BYTES_PER_SECOND, 20000)?; // 160 kbps
                    m.SetUINT32(&MF_MT_AAC_PAYLOAD_TYPE, 0)?; // AAC cru, sem cabeçalho ADTS
                } else {
                    m.SetUINT32(&MF_MT_AUDIO_BLOCK_ALIGNMENT, 4)?;
                    m.SetUINT32(&MF_MT_AUDIO_AVG_BYTES_PER_SECOND, 48000 * 4)?;
                }
                Ok(m)
            };
            // o encoder AAC do Windows quer a saída antes da entrada
            t.SetOutputType(0, &tipo(true).map_err(|e| e.to_string())?, 0).map_err(|e| format!("saída AAC: {e}"))?;
            t.SetInputType(0, &tipo(false).map_err(|e| e.to_string())?, 0).map_err(|e| format!("entrada PCM: {e}"))?;
            let tam_saida = t.GetOutputStreamInfo(0).map(|i| i.cbSize).unwrap_or(0).max(4096);
            let _ = t.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0);
            Ok(Aac { t, tam_saida, amostras: 0 })
        }
    }

    /// Entra PCM 16 bits estéreo 48 kHz; sai cada quadro AAC pronto (1024 amostras, ~21 ms).
    pub fn codificar(&mut self, pcm: &[u8], mut quadro: impl FnMut(&[u8])) -> Result<(), String> {
        unsafe {
            let buf = MFCreateMemoryBuffer(pcm.len() as u32).map_err(|e| e.to_string())?;
            let mut p = std::ptr::null_mut();
            buf.Lock(&mut p, None, None).map_err(|e| e.to_string())?;
            std::ptr::copy_nonoverlapping(pcm.as_ptr(), p, pcm.len());
            let _ = buf.Unlock();
            buf.SetCurrentLength(pcm.len() as u32).map_err(|e| e.to_string())?;
            let a = MFCreateSample().map_err(|e| e.to_string())?;
            a.AddBuffer(&buf).map_err(|e| e.to_string())?;
            let n = pcm.len() as u64 / 4;
            let _ = a.SetSampleTime((self.amostras * 10_000_000 / 48000) as i64);
            let _ = a.SetSampleDuration((n * 10_000_000 / 48000) as i64);
            self.amostras += n;
            self.t.ProcessInput(0, &a, 0).map_err(|e| format!("ProcessInput: {e}"))?;
            loop {
                let sb = MFCreateMemoryBuffer(self.tam_saida).map_err(|e| e.to_string())?;
                let sa = MFCreateSample().map_err(|e| e.to_string())?;
                sa.AddBuffer(&sb).map_err(|e| e.to_string())?;
                let mut out = [MFT_OUTPUT_DATA_BUFFER { dwStreamID: 0, pSample: ManuallyDrop::new(Some(sa)), dwStatus: 0, pEvents: ManuallyDrop::new(None) }];
                let mut status = 0u32;
                let r = self.t.ProcessOutput(0, &mut out, &mut status);
                drop(ManuallyDrop::take(&mut out[0].pSample));
                drop(ManuallyDrop::take(&mut out[0].pEvents));
                match r {
                    Ok(()) => {
                        let mut p = std::ptr::null_mut();
                        let mut n = 0u32;
                        sb.Lock(&mut p, None, Some(&mut n)).map_err(|e| e.to_string())?;
                        if n > 0 {
                            quadro(std::slice::from_raw_parts(p, n as usize));
                        }
                        let _ = sb.Unlock();
                    }
                    Err(e) if e.code() == MF_E_TRANSFORM_NEED_MORE_INPUT => return Ok(()),
                    Err(e) => return Err(format!("ProcessOutput: {e}")),
                }
            }
        }
    }
}

impl Drop for Aac {
    fn drop(&mut self) {
        unsafe {
            let _ = self.t.ProcessMessage(MFT_MESSAGE_NOTIFY_END_STREAMING, 0);
            let _ = MFShutdown();
        }
    }
}

#[cfg(test)]
mod teste {
    /// Um segundo de tom em 48 kHz vira ~47 quadros AAC, bem menores que o PCM.
    #[test]
    fn codifica_um_segundo() {
        let mut a = super::Aac::novo().expect("encoder");
        let (mut quadros, mut bytes) = (0, 0);
        for b in 0..100 {
            let pcm: Vec<u8> = (0..480)
                .flat_map(|i| {
                    let v = (((b * 480 + i) as f32 * 440.0 * std::f32::consts::TAU / 48000.0).sin() * 8000.0) as i16;
                    [v.to_le_bytes(), v.to_le_bytes()].concat()
                })
                .collect();
            a.codificar(&pcm, |q| {
                quadros += 1;
                bytes += q.len();
            })
            .unwrap();
        }
        assert!(quadros >= 40, "{quadros} quadros");
        assert!(bytes < 40_000, "{bytes} bytes");
    }
}
