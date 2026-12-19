'use strict';
// Visor da live nativa: abre o WebSocket de quem transmite, decodifica na placa (WebCodecs) e toca o som.
// Usado na janela principal e nas janelas destacadas (visor.html). Precisa de: el, eu.saida, st.surdo.

/** "avc1.PPCCLL" a partir do SPS do quadro-chave (Annex B). */
function codecDoSps(d) {
  for (let i = 0; i + 7 < d.length; i++) {
    if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 1 && (d[i + 3] & 0x1f) === 7) {
      const h = (x) => x.toString(16).padStart(2, '0');
      return 'avc1.' + h(d[i + 4]) + h(d[i + 5]) + h(d[i + 6]);
    }
  }
  return null;
}

// Toca o som da transmissão: PCM 16 bits estéreo 48 kHz.
// - Guarda ~80 ms antes de começar (a rede às vezes atrasa um pacote).
// - O relógio de som de cada PC anda um tiquinho diferente: em vez de jogar amostras fora (era o "crocante"),
//   toca até 0,4% mais rápido ou mais devagar, com interpolação, para manter os 80 ms. Não dá para ouvir.
// - Faltou som: abaixa suave (o corte seco é o "pipoco") e volta suave quando chega.
// - Acumulou demais (depois de uma travada): abaixa, pula para perto dos 80 ms e sobe de novo.
const CODIGO_TOCADOR = `
const SR = 48000, ALVO = SR * 0.08, RECOMECA = SR * 0.05, MAXIMO = SR * 0.4, PASSO = 1 / 240, AJUSTE = 0.004;
class Tocador extends AudioWorkletProcessor {
  constructor() {
    super();
    this.L = SR * 4; // quadros (estéreo intercalado: 2 números por quadro)
    this.buf = new Float32Array(this.L * 2); this.r = 0; this.w = 0; this.n = 0; this.f = 0;
    this.tocando = false; this.g = 0; this.e = 0; this.d = 0; this.vel = 1; this.pular = false;
    this.port.onmessage = (ev) => {
      if (ev.data === 'fim') { this.fim = true; return; }
      const s = ev.data, L = this.L;
      for (let i = 0; i + 1 < s.length; i += 2) {
        const k = this.w * 2;
        this.buf[k] = s[i] / 32768; this.buf[k + 1] = s[i + 1] / 32768;
        this.w = (this.w + 1) % L;
      }
      this.n += s.length >> 1;
      if (this.n > L - 2) { const sobra = this.n - (L - 2); this.r = (this.r + sobra) % L; this.n -= sobra; }
    };
  }
  process(_, saidas) {
    if (this.fim) return false; // visor fechado: o processador pode ser liberado
    const o = saidas[0], E = o[0], D = o[1] || o[0], L = this.L, B = this.buf;
    if (!this.tocando && this.n >= (this.g > 0 ? RECOMECA : ALVO)) this.tocando = true;
    if (this.n > MAXIMO) this.pular = true;
    // velocidade: proporcional a quanto passou ou faltou dos 80 ms, mudando devagar
    const alvoVel = 1 + Math.max(-AJUSTE, Math.min(AJUSTE, ((this.n - ALVO) / ALVO) * AJUSTE));
    this.vel += (alvoVel - this.vel) * 0.05;
    for (let i = 0; i < E.length; i++) {
      if (this.pular && this.g <= 0) {
        // já está mudo: descarta o excesso e volta a subir
        const sobra = Math.max(0, this.n - ALVO);
        this.r = (this.r + sobra) % L; this.n -= sobra; this.f = 0; this.pular = false;
      }
      if (this.tocando && this.n >= 2) {
        const k0 = this.r * 2, k1 = ((this.r + 1) % L) * 2, f = this.f;
        this.e = B[k0] + (B[k1] - B[k0]) * f;
        this.d = B[k0 + 1] + (B[k1 + 1] - B[k0 + 1]) * f;
        this.f += this.vel;
        while (this.f >= 1) { this.f -= 1; this.r = (this.r + 1) % L; this.n--; }
        this.g = this.pular ? Math.max(0, this.g - PASSO) : Math.min(1, this.g + PASSO);
      } else {
        this.tocando = false;
        this.g = Math.max(0, this.g - PASSO);
      }
      E[i] = this.e * this.g; D[i] = this.d * this.g;
    }
    return true;
  }
}
registerProcessor('tocador', Tocador);`;
let ctxSomTela = null, moduloTocador = null, tocadoresAtivos = 0;
/** Solta um tocador; sem nenhum tocando, o contexto de som para (era uma linha de áudio rodando à toa depois da live). */
function soltarTocador(t) {
  try { t.no.port.postMessage('fim'); t.no.disconnect(); t.ganho.disconnect(); t.an.disconnect(); } catch {}
  if (--tocadoresAtivos <= 0) { tocadoresAtivos = 0; ctxSomTela?.suspend().catch(() => {}); }
}
async function novoTocador() {
  if (!ctxSomTela) { ctxSomTela = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); if (eu.saida) ctxSomTela.setSinkId?.(eu.saida).catch(() => {}); }
  if (!st.surdo) ctxSomTela.resume().catch(() => {});
  // uma falha ao carregar não fica guardada (antes, deixava toda live sem som até reiniciar o app)
  moduloTocador ||= ctxSomTela.audioWorklet.addModule(URL.createObjectURL(new Blob([CODIGO_TOCADOR], { type: 'application/javascript' }))).catch((e) => { moduloTocador = null; throw e; });
  await moduloTocador;
  const no = new AudioWorkletNode(ctxSomTela, 'tocador', { outputChannelCount: [2] });
  tocadoresAtivos++;
  const ganho = ctxSomTela.createGain();
  no.connect(ganho).connect(ctxSomTela.destination);
  // para as ondas da live só de áudio (antes do volume: mexer no volume não achata o desenho)
  const an = ctxSomTela.createAnalyser(); an.fftSize = 64; an.smoothingTimeConstant = 0.72;
  no.connect(an);
  return { no, ganho, an };
}

// A placa decodifica H.264? Pergunta uma vez, antes da primeira live (errar custa esperar o próximo quadro-chave).
let acelVideo = 'prefer-hardware';
VideoDecoder.isConfigSupported?.({ codec: 'avc1.640033', codedWidth: 1920, codedHeight: 1080, hardwareAcceleration: 'prefer-hardware' })
  .then((r) => { if (!r.supported) acelVideo = 'no-preference'; }).catch(() => {});
// HEVC (só pela placa): quem transmite usa se todos na sala decodificam
const HEVC = 'hev1.1.6.L153.B0';
let suportaHevc = false;
VideoDecoder.isConfigSupported?.({ codec: HEVC, codedWidth: 1920, codedHeight: 1080, hardwareAcceleration: 'prefer-hardware' })
  .then((r) => { suportaHevc = !!r.supported; }).catch(() => {});

/** Quem transmite (ip) cujo UDP travou neste PC: até fechar o app, essa live vem pelo TCP. */
const udpRuim = new Set();

/** Conecta numa transmissão nativa e desenha num canvas. Com `comSom`, toca o som do PC de quem transmite.
 *  Com `udp`, recebe por UDP (o receptor em Rust entrega por ws://127.0.0.1); sem nada em 3 s, vai pelo TCP.
 *  `diretos` ([{ip, porta}], IPv6 ou IPv4 da internet): tenta cada um primeiro; sem nada em 2,5 s, vai para o próximo
 *  e, por último, para `ip` (o Radmin). */
function criarVisor(ip, porta, comSom = false, chave = '', udp = false, diretos = []) {
  const canvas = el('canvas', 'visor');
  const g = canvas.getContext('2d', { alpha: false, desynchronized: true });
  const tsLive = []; // horário (µs) dos quadros mostrados no último segundo da live
  const v = { canvas, w: 0, h: 0, fps: 0, mbps: 0, erro: null, quadros: 0, bytes: 0, total: 0, fechado: false, temSom: false, volume: 1, via: '' };
  // para comparar TCP e UDP: quadros mostrados, travadas (imagem parada mais de 150 ms) e a maior delas
  const med = { ini: 0, quadros: 0, ultimo: 0, travadas: 0, maior: 0, parado: 0 };
  // janela de 20 s para decidir se o UDP está travando (Wi-Fi com rajadas de perda): aí troca para TCP
  const janela = { ini: Date.now(), travadas: 0, parado: 0 };
  if (udp && udpRuim.has(ip)) udp = false;
  let tocador = null, criandoTocador = false;
  v.definirVolume = (x) => { v.volume = x; if (tocador) tocador.ganho.gain.value = x; };
  v.analisador = () => tocador?.an || null;
  let dec = null, cfg = '', esperandoChave = true;
  // pela placa de vídeo; se ela não der conta (driver com problema, sem placa), pelo processador
  let acel = acelVideo;
  const novoDecoder = () => { const d = new VideoDecoder({
    output: (f) => {
      v.erro = null; // voltou a mostrar imagem: um erro passageiro (som, um quadro ruim) não fica na tela
      if (canvas.width !== f.displayWidth || canvas.height !== f.displayHeight) {
        canvas.width = f.displayWidth; canvas.height = f.displayHeight;
        v.aoMudarTamanho?.(f.displayWidth, f.displayHeight);
      }
      g.drawImage(f, 0, 0);
      const agora = performance.now();
      if (!med.ini) med.ini = agora;
      else {
        // tela parada: quem transmite não manda quadro novo, e isso não é travada (antes contava, e o UDP ia para o TCP
        // à toa). Conta só o que chegou atrasado além do intervalo da própria captura.
        const gap = agora - med.ultimo - Math.max(0, (f.timestamp - (med.ultTs ?? f.timestamp)) / 1000);
        if (gap > 150) { med.travadas++; med.parado += gap; janela.travadas++; janela.parado += gap; }
        if (gap > med.maior) med.maior = gap;
      }
      med.ultimo = agora; med.ultTs = f.timestamp; med.quadros++;
      if (f.timestamp < (tsLive[tsLive.length - 1] ?? 0)) tsLive.length = 0; // a live recomeçou (o relógio dela volta a zero)
      tsLive.push(f.timestamp);
      v.w = f.displayWidth; v.h = f.displayHeight;
      f.close();
      v.quadros++;
    },
    error: (e) => {
      if (dec !== d) return; // erro de um decodificador que já foi trocado: não solta o novo
      if (acel === 'prefer-hardware' && /unsupported|not supported/i.test(e.message)) { acel = 'no-preference'; v.erro = null; }
      else v.erro = 'erro no vídeo: ' + e.message;
      dec = null; cfg = ''; esperandoChave = true; pedirChave();
    },
  }); return d; };
  let ws = null;
  // pede um quadro-chave a quem transmite (em vez de esperar o próximo, até 4 s com a imagem parada)
  let chaveEm = 0;
  const pedirChave = () => { if (ws?.readyState === 1 && Date.now() - chaveEm > 500) { chaveEm = Date.now(); try { ws.send(new Uint8Array([3])); } catch {} } };
  const aoChegar = (e) => {
    v.total += e.data.byteLength;
    const b = new Uint8Array(e.data);
    if (b[0] === 2 && b.length > 10) { // som
      v.bytes += b.length;
      if (!comSom) return;
      v.temSom = true;
      if (b[1] === 2) { somAac(b, new DataView(e.data).getBigUint64(2, true)); return; } // AAC (desde a 1.2.8)
      tocarPcm(e.data, b[1] === 1);
      return;
    }
    aoVideo(e, b);
  };
  // AAC: o decodificador do WebView devolve PCM em float, que vira 16 bits para o mesmo tocador
  let adec = null;
  const somAac = (b, ts) => {
    if (!adec || adec.state === 'closed') {
      adec = new AudioDecoder({
        output: (ad) => {
          const n = ad.numberOfFrames, L = new Float32Array(n), D = new Float32Array(n);
          ad.copyTo(L, { planeIndex: 0, format: 'f32-planar' });
          if (ad.numberOfChannels > 1) ad.copyTo(D, { planeIndex: 1, format: 'f32-planar' }); else D.set(L);
          ad.close();
          const s = new Int16Array(n * 2);
          for (let i = 0; i < n; i++) { s[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; s[2 * i + 1] = Math.max(-1, Math.min(1, D[i])) * 32767; }
          tocarPcm(s.buffer, false, 0);
        },
        error: (err) => { v.erro = 'som: ' + err.message; adec = null; },
      });
      adec.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([0x11, 0x90]) });
    }
    try { adec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Number(ts), data: b.subarray(10) })); } catch (err) { v.erro = 'som: ' + err.message; adec = null; }
  };
  function tocarPcm(dados, meiaTaxa, ini = 10) {
      { // nível do som recebido (para o indicador e para testes)
        const s = new Int16Array(dados, ini);
        let soma = 0;
        for (let i = 0; i < s.length; i += 8) soma += s[i] * s[i];
        v.nivel = Math.sqrt(soma / Math.max(1, s.length / 8)) / 32768;
        v.amostra = s;
        if (v.historico) { v.historico.push(s); if (v.historico.length > 400) v.historico.shift(); }
      }
      // 24 kHz (b[1] === 1): volta para 48 kHz repetindo com média, para o tocador (que é de 48 kHz)
      let pcm = new Int16Array(dados, ini);
      if (meiaTaxa) {
        const o = new Int16Array(pcm.length * 2);
        for (let i = 0; i < pcm.length; i += 2) {
          const j = i + 2 < pcm.length ? i + 2 : i;
          o[2 * i] = pcm[i]; o[2 * i + 1] = pcm[i + 1];
          o[2 * i + 2] = (pcm[i] + pcm[j]) >> 1; o[2 * i + 3] = (pcm[i + 1] + pcm[j + 1]) >> 1;
        }
        pcm = o;
      }
      if (tocador) tocador.no.port.postMessage(pcm);
      else if (!criandoTocador && !(Date.now() < v.somDepois)) {
        criandoTocador = true;
        novoTocador().then((t) => { if (v.fechado) { soltarTocador(t); return; } tocador = t; t.ganho.gain.value = v.volume; })
          .catch((err) => { v.erro = 'som: ' + err.message; criandoTocador = false; v.somDepois = Date.now() + 5000; }); // tenta de novo daqui a 5 s
      }
  }
  function aoVideo(e, b) {
    if (b.length < 15 || b[0] !== 1) return;
    v.bytes += b.length;
    // janela escondida ou minimizada: não decodifica (o som continua); ao voltar, pede um quadro-chave
    if (document.hidden) { esperandoChave = true; return; }
    const dv = new DataView(e.data);
    const chave = (b[1] & 1) === 1, hevc = (b[1] & 2) !== 0;
    const ts = Number(dv.getBigUint64(2, true));
    const w = dv.getUint16(10, true), h = dv.getUint16(12, true);
    const dados = b.subarray(14);
    if (chave) {
      const codec = hevc ? HEVC : codecDoSps(dados) || 'avc1.640033';
      const c = `${codec} ${w}x${h}`;
      if (!dec || cfg !== c) {
        try { if (dec && dec.state !== 'closed') dec.close(); } catch {}
        dec = novoDecoder();
        dec.configure({ codec, codedWidth: w, codedHeight: h, hardwareAcceleration: acel, optimizeForLatency: true });
        cfg = c;
      }
      esperandoChave = false;
    }
    if (!dec || esperandoChave) return;
    if (dec.decodeQueueSize > 30) { esperandoChave = true; pedirChave(); return; } // atrasou muito: pula até o próximo quadro-chave
    try { dec.decode(new EncodedVideoChunk({ type: chave ? 'key' : 'delta', timestamp: ts, data: dados })); }
    catch (err) { v.erro = err.message; esperandoChave = true; pedirChave(); }
  };
  const conectar = (url) => {
    let w;
    try { w = new WebSocket(url); } catch { v.erro = 'sem conexão com a live'; return; }
    w.binaryType = 'arraybuffer';
    w.onmessage = aoChegar;
    w.onerror = () => { if (ws === w) v.erro = 'não consegui conectar'; };
    w.onclose = () => { if (ws === w) v.fechar(); }; // solta decodificador, som e relógio (a sala abre de novo se a live seguir)
    ws = w;
  };
  // TCP só pelo Radmin (o servidor de TCP da live não ouve na internet)
  const ipTcp = ip;
  const porTcp = () => {
    if (ipTcp.includes(':')) { v.erro = 'sem conexão com a live'; return; }
    v.via = 'tcp'; conectar(`ws://${ipTcp}:${porta}/${chave}`);
  };
  const chamar = window.__TAURI__?.core?.invoke;
  // caminhos por UDP, na ordem: o direto, depois o Radmin (se quem transmite aceita UDP); por último, TCP
  // UDP já travou com essa pessoa: direto para o TCP pelo Radmin, até fechar o app (antes os caminhos diretos tentavam de novo e travavam ~40 s)
  const caminhos = udpRuim.has(ip) && !ip.includes(':') ? [] : [...diretos, ...(udp ? [{ ip, porta }] : [])];
  const tentar = (i) => {
    if (v.fechado) return;
    if (i >= caminhos.length || !chamar) { porTcp(); return; }
    const alvo = caminhos[i];
    v.via = alvo.ip.startsWith('26.') ? 'udp' : 'direto';
    chamar('assistir_udp', { ip: alvo.ip, porta: alvo.porta, chave, perda: window.__perdaTeste || undefined, banda: window.__bandaTeste || undefined }).then((r) => {
      if (v.fechado) return;
      conectar(`ws://127.0.0.1:${r.porta}/${r.token}`);
      // nada em 2,5 s: o UDP não passa nesse caminho (firewall, por exemplo); vai pelo próximo
      setTimeout(() => {
        if (v.fechado || v.total > 0) return;
        const velho = ws; ws = null;
        try { velho?.close(); } catch {}
        window.__TAURI__?.core?.invoke('registrar', { nivel: 'info', texto: `visor: nada pelo caminho ${v.via} em 2,5 s, tentando o próximo` }).catch(() => {});
        tentar(i + 1);
      }, 2500);
    }).catch(() => tentar(i + 1));
  };
  tentar(0);
  // resumo no registro a cada minuto assistindo (e o resto ao sair): quadros por segundo e travadas
  const resumir = () => {
    if (med.quadros <= 60 || !comSom) return;
    const s = (med.ultimo - med.ini) / 1000;
    window.__TAURI__?.core?.invoke('registrar', { nivel: 'info', texto: `visor (${v.via}): ${Math.round(s)} s, ${(med.quadros / s).toFixed(1)} qps, ${med.travadas} travadas (maior ${Math.round(med.maior)} ms, ${(med.parado / 1000).toFixed(1)} s parado)` }).catch(() => {});
    Object.assign(med, { ini: med.ultimo, quadros: 0, travadas: 0, maior: 0, parado: 0 });
  };
  let segundos = 0;
  const relogio = setInterval(() => {
    // qps pelo relógio da live (o horário de cada quadro, de quem transmite): o atraso da rede e do relógio daqui não
    // mexem no número; só cai quando falta quadro de verdade. Sem quadro neste segundo, 0.
    const fim = tsLive[tsLive.length - 1] ?? 0;
    while (tsLive.length && tsLive[0] <= fim - 1e6) tsLive.shift();
    v.fps = v.quadros ? tsLive.length : 0;
    v.mbps = (v.bytes * 8) / 1e6; v.quadros = 0; v.bytes = 0;
    if (++segundos % 60 === 0) resumir();
    if (Date.now() - janela.ini >= 20000) {
      // com perda na rede, o TCP trava mais que o UDP (teste de 30/11: 30% de perda, o UDP recuperava 98% e o TCP travava todo minuto).
      // Só troca com duas janelas ruins seguidas, e a primeira (a entrada, com o quadro-chave) não conta.
      const ruim = janela.travadas >= 3 || janela.parado > 600;
      janela.ruins = ruim && janela.contar ? (janela.ruins || 0) + 1 : 0;
      janela.contar = true;
      if ((v.via === 'udp' || v.via === 'direto') && janela.ruins >= 2) trocarParaTcp();
      Object.assign(janela, { ini: Date.now(), travadas: 0, parado: 0 });
    }
  }, 1000);
  function trocarParaTcp() {
    window.__TAURI__?.core?.invoke('registrar', { nivel: 'info', texto: `visor: UDP travando (${janela.travadas} travadas, ${(janela.parado / 1000).toFixed(1)} s parado em 20 s), trocando para TCP` }).catch(() => {});
    resumir();
    udpRuim.add(ip);
    if (ipTcp.includes(':')) return; // só IPv6: não tem TCP para onde ir
    const velho = ws; ws = null;
    try { velho?.close(); } catch {}
    esperandoChave = true;
    porTcp();
  }
  const aoVoltar = () => { if (!document.hidden) pedirChave(); };
  document.addEventListener('visibilitychange', aoVoltar);
  v.fechar = () => {
    if (!v.fechado) resumir();
    document.removeEventListener('visibilitychange', aoVoltar);
    v.fechado = true;
    clearInterval(relogio);
    try { ws?.close(); } catch {}
    try { if (dec && dec.state !== 'closed') dec.close(); } catch {}
    if (tocador) { soltarTocador(tocador); tocador = null; }
    try { if (adec && adec.state !== 'closed') adec.close(); } catch {}
  };
  return v;
}
