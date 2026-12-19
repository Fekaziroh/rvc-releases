'use strict';
// Transmissão de tela: pela placa de vídeo (nativa) ou pelo navegador, quem assiste e estatísticas.

// ------------------------------------------------------------ transmissão
// O WebRTC começa estimando ~0,3 Mbps e sobe devagar; enquanto isso a transmissão fica
// com poucos quadros. Na rede Radmin a banda é conhecida, então já começamos no preset.
// Os parâmetros x-google-* da descrição recebida controlam o que NÓS enviamos.

/** Resolução, qps e bitrate da transmissão, a partir da qualidade e do fps escolhidos. */
function alvo() {
  const q = QUALIDADES[eu.qualidade] || QUALIDADES['1080'];
  let w = q.w, h = q.h;
  if (!w) {
    const s = st.fonteSel || (st.tela || st.previa)?.getVideoTracks()[0]?.getSettings();
    w = s?.largura || s?.width || Math.round(screen.width * devicePixelRatio);
    h = s?.altura || s?.height || Math.round(screen.height * devicePixelRatio);
  }
  // Teto de taxa (1080p 5 Mbps, origem 8 Mbps): quem transmite manda uma cópia para cada
  // espectador, então com 3 ou 4 assistindo o upload soma rápido e a voz sofre. 1080p60 ~5, 1440p60 ~7, 4K ~10.
  // É o teto: a taxa é variável, tela parada gasta bem menos.
  const pixels = (w * h) / (1920 * 1080);
  const mbps = Math.min(10, Math.max(3, Math.round(5 * pixels ** 0.6 * (eu.fps / 60) ** 0.5)));
  return { w, h, fps: eu.fps, mbps, chave: `${eu.qualidade}-${eu.fps}` };
}

function restricoesCaptura() {
  const q = QUALIDADES[eu.qualidade] || QUALIDADES['1080'];
  const v = { frameRate: { ideal: eu.fps, max: eu.fps } };
  if (q.w) { v.width = { max: q.w }; v.height = { max: q.h }; }
  return v;
}

function ajustarBitrateSdp(sdp, par = null) {
  const max = alvo().mbps * 1000; // kbps
  const ini = Math.round(max * 0.8), min = Math.round(max * 0.4);
  const params = `x-google-start-bitrate=${ini};x-google-min-bitrate=${min};x-google-max-bitrate=${max}`;
  // a câmera fica fora: o piso da tela (40% do teto) prendia a câmera em vários Mbps
  let camMid = null;
  try { camMid = par?.sCam ? par.pc.getTransceivers().find((x) => x.sender === par.sCam)?.mid ?? null : null; } catch {}
  // por seção (m=...): cada uma com os seus números de codec
  const secoes = [];
  for (const l of sdp.split('\r\n')) { if (l.startsWith('m=') || !secoes.length) secoes.push([]); secoes[secoes.length - 1].push(l); }
  return secoes.map((linhas) => {
    if (!linhas[0].startsWith('m=video') || (camMid != null && linhas.includes('a=mid:' + camMid))) return linhas.join('\r\n');
    const pts = new Set();
    for (const l of linhas) { const m = /^a=rtpmap:(\d+) (H264|VP8|VP9|AV1)\//i.exec(l); if (m) pts.add(m[1]); }
    const comFmtp = new Set();
    const saida = linhas.map((l) => {
      const m = /^a=fmtp:(\d+) (.*)$/.exec(l);
      if (!m || !pts.has(m[1])) return l;
      comFmtp.add(m[1]);
      return `a=fmtp:${m[1]} ${m[2].replace(/;?x-google-(start|min|max)-bitrate=\d+/g, '')};${params}`;
    });
    // codecs sem linha fmtp (VP8): cria uma logo depois do rtpmap
    const final = [];
    for (const l of saida) {
      final.push(l);
      const m = /^a=rtpmap:(\d+) /.exec(l);
      if (m && pts.has(m[1]) && !comFmtp.has(m[1])) final.push(`a=fmtp:${m[1]} ${params}`);
    }
    return final.join('\r\n');
  }).join('\r\n');
}

function pontosH264(c) {
  const f = c.sdpFmtpLine || '';
  let p = 0;
  if (f.includes('packetization-mode=1')) p += 2;
  if (/profile-level-id=42e0/i.test(f)) p += 1;
  return p;
}

function preferirCodec(par) {
  const tr = par.pc.getTransceivers().find((t) => t.sender === par.sTelaV);
  if (!tr || !tr.setCodecPreferences) return false;
  const caps = RTCRtpReceiver.getCapabilities('video');
  if (!caps) return false;
  try {
    if (eu.codec === 'auto') {
      tr.setCodecPreferences([]);
    } else {
      const mime = { h264: 'video/H264', vp8: 'video/VP8', vp9: 'video/VP9', av1: 'video/AV1' }[eu.codec];
      const pri = caps.codecs.filter((c) => c.mimeType === mime);
      if (!pri.length) { aviso('Este PC não tem o codec ' + mime + '. Usando o automático.'); tr.setCodecPreferences([]); }
      else {
        if (mime === 'video/H264') pri.sort((a, b) => pontosH264(b) - pontosH264(a));
        tr.setCodecPreferences([...pri, ...caps.codecs.filter((c) => c.mimeType !== mime)]);
      }
    }
  } catch (e) { console.warn('codec', e); }
  const mudou = par.codecUsado !== null && par.codecUsado !== eu.codec;
  par.codecUsado = eu.codec;
  return mudou;
}

function adicionarTela(par) {
  const v = st.tela.getVideoTracks()[0];
  const a = st.tela.getAudioTracks()[0];
  let renegociar = false;
  if (par.sTelaV) { par.sTelaV.replaceTrack(v).catch(() => {}); renegociar = preferirCodec(par) || par.presetSdp !== alvo().chave; }
  else { par.sTelaV = par.pc.addTrack(v, st.telaMsid); preferirCodec(par); }
  if (a) { if (par.sTelaA) par.sTelaA.replaceTrack(a).catch(() => {}); else par.sTelaA = par.pc.addTrack(a, st.telaMsid); }
  else if (par.sTelaA) par.sTelaA.replaceTrack(null).catch(() => {});
  if (renegociar) negociar(par);
  aplicarParametros(par);
  enviarEstado(par);
}

/** A voz na frente de tudo: prioridade alta na rede (com live e câmera juntas, o vídeo cede primeiro). */
async function prioridadeVoz(par) {
  if (par.vozPrioridade) return;
  const s = par.pc.getSenders().find((x) => x.track?.kind === 'audio' && x !== par.sTelaA);
  if (!s) return;
  const prm = s.getParameters();
  if (!prm.encodings?.length) return; // ainda negociando; o tique tenta de novo
  for (const e of prm.encodings) { e.priority = 'high'; e.networkPriority = 'high'; }
  try { await s.setParameters(prm); par.vozPrioridade = true; } catch (e) { par.vozPrioridade = true; console.warn('prioridade da voz', e); }
}

async function aplicarParametros(par) {
  prioridadeVoz(par);
  const s = par.sTelaV;
  if (!s || !s.track || par.aplicando) return;
  const prm = s.getParameters();
  if (!prm.encodings || !prm.encodings.length) return; // ainda negociando; o tique tenta de novo
  const p = alvo();
  const bps = p.mbps * 1e6;
  // se faltar banda ou processador, mantém os quadros e baixa a resolução
  const deg = 'maintain-framerate';
  const enc = prm.encodings[0];
  if (enc.maxBitrate === bps && enc.maxFramerate === p.fps && (par.semDeg || prm.degradationPreference === deg)) return;
  enc.maxBitrate = bps;
  enc.maxFramerate = p.fps;
  if (!par.semDeg) prm.degradationPreference = deg;
  par.aplicando = true;
  try { await s.setParameters(prm); }
  catch (e) {
    if (!par.semDeg) { par.semDeg = true; console.warn('degradationPreference não aceito', e); }
    else console.warn('setParameters', e);
  } finally { par.aplicando = false; }
}

const pararStream = (s) => s?.getTracks().forEach((t) => { t.onended = null; t.stop(); });

/** Abre o seletor do Windows. O som é sempre pedido, mas só vai ligado se a pessoa marcar. */
async function escolherFonte() {
  try {
    const s = await navigator.mediaDevices.getDisplayMedia({
      video: restricoesCaptura(),
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      systemAudio: 'include', selfBrowserSurface: 'exclude',
    });
    // 'detail' faz o Chromium tratar como tela de texto e travar perto de 30 qps.
    s.getVideoTracks()[0].contentHint = 'motion';
    s.getAudioTracks().forEach((t) => (t.enabled = st.somPc));
    return s;
  } catch (e) {
    if (e.name !== 'NotAllowedError') (aviso('Não foi possível capturar a tela.', true), registrar('erro', 'capturar tela: ' + e.name + ' ' + e.message));
    return null;
  }
}

/** Mostra a prévia e as opções. Nada é enviado até clicar em "Compartilhar tela". */
function mostrarPrevia(s) {
  if (st.previa && st.previa !== s) pararStream(st.previa);
  st.previa = s;
  $('previa').srcObject = s;
  s.getVideoTracks()[0].onended = () => { if (st.previa === s && $('dlg-tela').open) $('dlg-tela').close('cancelar'); };
  const temSom = s.getAudioTracks().length > 0;
  $('chk-som').disabled = !temSom;
  $('chk-som').checked = temSom && st.somPc;
  $('som-rotulo').textContent = 'Som da tela';
  nomeFontePrevia(s.getVideoTracks()[0]?.label, false);
  $('som-indisponivel').classList.toggle('oculto', temSom);
  $('aviso-som').classList.toggle('oculto', !(temSom && st.somPc));
  renderOpcoesTela();
  if (!$('dlg-tela').open) $('dlg-tela').showModal();
}

/** Cabeçalho da prévia: o que vai ser transmitido. */
function nomeFontePrevia(nome, janela) {
  $('tela-fonte').textContent = nome || '';
  if (!$('trocar-ic').firstChild) $('trocar-ic').append(icone('trocarTela'));
  if (!$('som-orbe').firstChild) $('som-orbe').append(icone('altoFalante'));
  if (!$('tela-ic').firstChild) $('tela-ic').append(icone('tela'));
}
async function abrirTransmitirNavegador() {
  const s = await escolherFonte();
  if (!s) return;
  if (!st.sala) { pararStream(s); return; }
  mostrarPrevia(s);
}

// ------------------------------------------------------------ transmissão nativa (placa de vídeo)
// Captura e codificação ficam no lado Rust (Windows Graphics Capture + encoder H.264 da placa).
// Quem assiste abre um WebSocket direto no PC de quem transmite e decodifica na placa (WebCodecs).
const transmitindo = () => !!st.tela || !!st.nativo?.compartilhando;

// (o visor da live fica em visor-nucleo.js, usado também nas janelas destacadas)

/** Nosso seletor de tela/janela, no lugar do seletor do navegador. */
function escolherFonteNativa() {
  return new Promise(async (resolve) => {
    const dlg = $('dlg-fontes');
    const grade = $('grade-fontes');
    let fontes = [], aba = 'tela', escolhida = null, modo = st.soAudio ? 'audio' : 'tela';
    const desenhar = () => {
      for (const b of dlg.querySelectorAll('.aba')) b.classList.toggle('sel', b.dataset.aba === aba);
      for (const b of dlg.querySelectorAll('.modo-fonte')) { b.classList.toggle('sel', b.dataset.modo === modo); b.setAttribute('aria-checked', b.dataset.modo === modo); }
      dlg.classList.toggle('modo-audio', modo === 'audio');
      grade.replaceChildren();
      if (modo === 'audio') {
        // só o som de uma janela (o programa: Spotify, navegador...); a imagem não importa
        if (!fontes.length) grade.append(el('p', 'sub', 'Carregando…'));
        const cartaoAudio = (f, nome, ic) => {
          const b = el('button', 'fonte fonte-audio'); b.type = 'button';
          b.append(iconeApp(f.icone, ic), el('span', 'fonte-nome', nome)); b.title = nome;
          b.onclick = () => { escolhida = { ...f, soAudio: true, nomeAudio: nome, iconeAudio: f.icone || null }; dlg.close('ok'); };
          grade.append(b);
        };
        for (const f of fontes.filter((x) => x.tipo === 'janela')) cartaoAudio(f, f.nome, 'musica');
        return;
      }
      const lista = fontes.filter((f) => f.tipo === aba);
      if (!lista.length) grade.append(fontes.length ? estadoVazio(aba === 'janela' ? 'quadrado' : 'tela', 'Nada aqui', 'pequeno') : el('p', 'sub', 'Carregando…'));
      for (const f of lista) {
        const b = el('button', 'fonte');
        b.type = 'button';
        const mini = el('div', 'fonte-mini');
        if (f.miniatura) { const img = el('img'); img.src = f.miniatura; img.alt = ''; mini.append(img); }
        b.append(mini, el('span', 'fonte-nome', f.nome));
        b.title = `${f.nome} (${f.largura}×${f.altura})`;
        b.onclick = () => { escolhida = f; dlg.close('ok'); };
        grade.append(b);
      }
    };
    for (const b of dlg.querySelectorAll('.aba')) b.onclick = () => { aba = b.dataset.aba; desenhar(); };
    for (const b of dlg.querySelectorAll('.modo-fonte')) b.onclick = () => { if (modo === b.dataset.modo) return; modo = b.dataset.modo; som('aba'); desenhar(); UI.animar(grade, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: UI.SUAVE }); };
    for (const o of dlg.querySelectorAll('.orbe-modo[data-ic], .modo-fonte[data-ic]')) if (!o.firstChild) o.append(icone(o.dataset.ic));
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok' ? escolhida : null), { once: true });
    desenhar();
    dlg.showModal();
    try { fontes = await invoke('listar_fontes'); } catch (e) { (aviso('Não foi possível listar as telas.', true), registrar('erro', 'listar telas: ' + e)); }
    desenhar();
  });
}

/** Abre (ou reabre) a captura. Pedidos seguidos (vários cliques em qualidade) não correm juntos:
 *  enquanto um abre, o próximo espera e só o último é refeito, com o que estiver escolhido no fim. */
let capturaAbrindo = null, capturaDeNovo = false;
function iniciarCapturaNativa() {
  if (capturaAbrindo) { capturaDeNovo = true; return capturaAbrindo; }
  capturaAbrindo = (async () => {
    let r;
    do { capturaDeNovo = false; r = await iniciarCapturaJa(); } while (capturaDeNovo && r);
    return r;
  })().finally(() => { capturaAbrindo = null; });
  return capturaAbrindo;
}
async function iniciarCapturaJa() {
  if (!st.fonteSel) return false;
  const q = QUALIDADES[eu.qualidade] || QUALIDADES['1080'];
  const hevc = querHevc();
  // só o áudio: a imagem vai mínima (quem tem versão antiga ainda vê a janela, parada)
  const pedido = st.soAudio ? { fonte: st.fonteSel.id, largura_max: 320, altura_max: 180, fps: 1, mbps: 1, hevc: false }
    : { fonte: st.fonteSel.id, largura_max: q.w || 0, altura_max: q.h || 0, fps: eu.fps, mbps: alvo().mbps, hevc };
  const ger = st.gerNativo || 0;
  try {
    const r = await invoke('iniciar_captura', { pedido });
    // a live parou enquanto a captura abria: não ressuscita o estado (nem o som do PC que vem depois)
    if (ger !== (st.gerNativo || 0)) { invoke('parar_captura').catch(() => {}); return null; }
    st.taxaLive = null; // a captura recomeçou com taxa e altura do zero
    st.hevcPedido = hevc; st.hevcDesde = 0;
    registrar('info', `live: ${r.info?.hevc ? 'HEVC' : 'H.264'}${hevc && !r.info?.hevc ? ' (a placa não codifica HEVC)' : ''}`);
    st.nativo = { ...(st.nativo || {}), porta: r.porta, chave: r.chave, ip: r.ip, ip6: r.ip6 || null, ip4: r.ip4 || null, info: r.info, compartilhando: st.nativo?.compartilhando || false };
    return true;
  } catch (e) {
    st.hevcPedido = hevc; // não tenta de novo a cada tique (e sem repetir o aviso)
    registrar('erro', 'captura pela placa de vídeo: ' + e);
    (aviso('Não foi possível transmitir pela placa de vídeo.', true), registrar('erro', 'captura nativa: ' + e));
    return false;
  }
}

/** Mudou qualidade ou quadros com a live no ar: aplica sem derrubar quem assiste. */
async function aplicarAoVivo() {
  if (st.nativo) { await iniciarCapturaNativa(); renderLive(); return; }
  if (!st.tela) return;
  const v = st.tela.getVideoTracks()[0];
  try { await v.applyConstraints(restricoesCaptura()); } catch (e) { console.warn('applyConstraints', e); }
  for (const par of st.pares.values()) adicionarTela(par);
  renderLive();
}

/** Troca a tela/janela com a live no ar. */
async function trocarTelaAoVivo() {
  if (st.nativo) {
    const f = await escolherFonteNativa();
    if (!f || !st.nativo) return;
    st.fonteSel = f;
    const eraAudio = st.soAudio;
    st.soAudio = !!f.soAudio;
    if ((await iniciarCapturaNativa()) === null || !st.nativo || !st.sala) return;
    if (st.soAudio && !st.somPc) { st.somPc = true; await ligarSomNativo(); }
    textoSomNativo();
    setTimeout(tirarPrevia, 1500);
    if (eraAudio !== st.soAudio) { for (const par of st.pares.values()) enviarEstado(par); atualizarMidia(); renderLive(); }
    registrar('info', `live trocou para: ${f.tipo}`);
    return;
  }
  const s = await escolherFonte();
  if (!s || !st.tela) { pararStream(s); return; }
  const antiga = st.tela;
  s.getVideoTracks()[0].onended = () => pararTela();
  s.getAudioTracks().forEach((t) => (t.enabled = st.somPc));
  st.tela = s;
  for (const par of st.pares.values()) adicionarTela(par);
  antiga.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  atualizarMidia();
}

async function alternarSomAoVivo() {
  st.somPc = !st.somPc;
  if (st.nativo) await ligarSomNativo();
  else st.tela?.getAudioTracks().forEach((t) => (t.enabled = st.somPc));
  renderLive();
}

function menuQualidade(botao) {
  UI.abrirMenu({ ancora: botao }, Object.entries(QUALIDADES).map(([k, q]) => ({
    texto: q.nome, marcado: eu.qualidade === k,
    acao: () => { if (eu.qualidade === k) return; eu.qualidade = k; salvarEmBreve(); aplicarAoVivo(); },
  })));
}
function menuFps(botao) {
  UI.abrirMenu({ ancora: botao }, OPCOES_FPS.map((f) => ({
    texto: `${f} qps`, marcado: eu.fps === f,
    acao: () => { if (eu.fps === f) return; eu.fps = f; salvarEmBreve(); aplicarAoVivo(); },
  })));
}

async function abrirTransmitir() {
  if (st.semNativo) return abrirTransmitirNavegador();
  const f = await escolherFonteNativa();
  if (!f || !st.sala) return;
  st.fonteSel = f;
  st.soAudio = !!f.soAudio;
  const ok = await iniciarCapturaNativa();
  // saiu da sala (ou desligaram a chamada) enquanto a captura abria: não fica transmitindo fora dela
  if (ok === null || (ok && !st.sala)) { if (ok) pararNativo(); return; }
  if (!ok) {
    if (st.soAudio) { st.soAudio = false; return; } // sem a captura nativa não há como mandar só o som
    st.semNativo = true;
    aviso('Usando o modo do navegador para transmitir.');
    return abrirTransmitirNavegador();
  }
  if (st.soAudio) { st.somPc = true; await ligarSomNativo(); if (st.somPc && st.sala && st.nativo) comecarNativo(); else pararNativo(); return; } // sem prévia: não tem o que ver
  mostrarPreviaNativa();
}

function mostrarPreviaNativa() {
  $('previa').classList.add('oculto');
  if (!st.visorPrevia) {
    st.visorPrevia = criarVisor(st.nativo.ip, st.nativo.porta, false, st.nativo.chave);
    $('previa').parentElement.prepend(st.visorPrevia.canvas);
  }
  $('chk-som').disabled = false;
  $('chk-som').checked = st.somPc;
  textoSomNativo();
  $('som-indisponivel').classList.remove('oculto');
  $('aviso-som').classList.add('oculto');
  ligarSomNativo();
  renderOpcoesTela();
  if (!$('dlg-tela').open) $('dlg-tela').showModal();
}

function textoSomNativo() {
  const janela = st.fonteSel?.tipo === 'janela';
  nomeFontePrevia(st.fonteSel?.nome, janela);
  $('som-rotulo').textContent = janela ? 'Som da janela' : 'Som da tela';
  $('som-indisponivel').textContent = janela ? '' : '(sem a voz dos amigos)';
}

async function ligarSomNativo() {
  try { await invoke('som_pc', { ligado: !!st.somPc }); }
  catch (e) {
    (aviso('Não foi possível capturar o som.', true), registrar('erro', 'som do PC: ' + e));
    st.somPc = false;
    $('chk-som').checked = false;
  }
}

function fecharPreviaNativa() {
  st.visorPrevia?.fechar();
  st.visorPrevia?.canvas.remove();
  st.visorPrevia = null;
  $('previa').classList.remove('oculto');
}

function comecarNativo() {
  if (!st.nativo || !st.sala) { pararNativo(); return; }
  fecharPreviaNativa();
  st.nativo.compartilhando = true;
  registrar('info', st.soAudio ? 'live começou: só o áudio' : `live começou: ${eu.qualidade} ${eu.fps} qps (placa de vídeo)`);
  som('live');
  clearInterval(st.previaTimer); st.previaTimer = setInterval(tirarPrevia, 30000); setTimeout(tirarPrevia, 2500);
  for (const par of st.pares.values()) enviarEstado(par);
  anunciar();
  atualizarMidia();
  render();
}

// ------------------------------------------------------------ prévia da live: uma imagem pequena a cada 30 s
// Só o código dela vai no anúncio; quem quer ver (cartão do Início, mouse em cima do AO VIVO) pede a imagem direto.
async function tirarPrevia() {
  if (!st.nativo?.compartilhando || st.soAudio || !st.fonteSel || st.privada) { if (st.minhaPrevia) { st.minhaPrevia = null; anunciar(); } return; }
  try {
    const img = await invoke('miniatura_fonte', { fonte: st.fonteSel.id });
    if (!img || !st.nativo?.compartilhando) return;
    st.minhaPrevia = { id: Date.now().toString(36), img };
    anunciar();
  } catch (e) { registrar('aviso', 'prévia da live: ' + e); }
}
/** A prévia mais recente de quem está ao vivo (pede de novo quando muda). */
function previaDe(p) {
  if (!p?.prv || !p.porta) return null;
  const c = (st.previas ||= new Map()).get(p.id);
  if (c?.id !== p.prv && Date.now() - (c?.pedida || 0) > 20000) { st.previas.set(p.id, { ...c, pedida: Date.now() }); enviarDireto(p.ip, p.porta, { tipo: 'pedir-previa' }); }
  return c?.img || null;
}
function receberPrevia(m) {
  if (!/^[a-z0-9]{6,12}$/.test(m.id || '') || typeof m.img !== 'string' || m.img.length > 90000 || !IMG_B64.jpg.test(m.img)) return;
  (st.previas ||= new Map()).set(m.de, { id: m.id, img: m.img, pedida: Date.now() });
  if (noInicio) renderInicioTela();
  if (st.previaHover?.id === m.de) st.previaHover.mostrar();
}
/** Mouse em cima de quem está ao vivo: a prévia flutua ao lado. */
function previaAoPassar(alvo, id) {
  let pop = null, vigia = 0;
  const tirar = () => { clearInterval(vigia); st.previaHover = null; const p = pop; pop = null; if (p) UI.animar(p, [{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).finished.then(() => p.remove(), () => p.remove()); };
  const mostrar = () => {
    const meu = id === eu.id;
    const p = meu ? null : st.presenca.get(id);
    const img = meu ? st.minhaPrevia?.img : previaDe(p);
    if (!pop) {
      // balão saindo do AO VIVO: o < aponta para o selo, a borda vermelha diz que é ao vivo
      pop = el('div', 'previa-flutuante');
      const quadro = el('div', 'previa-quadro'), rod = el('div', 'previa-rod');
      rod.append(el('span', 'previa-nome', meu ? 'Sua live' : nomeNoServidor(id, p?.nome || '')));
      quadro.append(el('img'), el('div', 'previa-espera', 'Carregando prévia…'), rod);
      pop.append(quadro);
      document.body.append(pop);
      UI.animar(pop, [{ opacity: 0, transform: 'translateY(6px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: UI.MOLA });
    }
    pop.classList.toggle('sem-img', !img);
    if (img) pop.querySelector('img').src = img;
    else pop.querySelector('.previa-espera').textContent = (meu || p?.prv) ? 'Carregando prévia…' : 'Sem prévia';
    const r = alvo.getBoundingClientRect(), meio = r.top + r.height / 2;
    const topo = Math.max(8, Math.min(innerHeight - 150, meio - 68));
    // sem espaço à direita (AO VIVO perto da borda): o balão sai para a esquerda, com o bico do outro lado
    const esq = r.right + 12 + 242 > innerWidth && r.left - 254 >= 8;
    pop.classList.toggle('esq', esq);
    pop.style.left = (esq ? r.left - 252 : Math.min(innerWidth - 254, r.right + 12)) + 'px';
    pop.style.top = topo + 'px';
    pop.style.setProperty('--seta', Math.max(14, Math.min(121, meio - topo)) + 'px');
  };
  // a lista pode ser redesenhada com o mouse em cima (aí o mouseleave não chega): confere enquanto está aberta
  alvo.addEventListener('mouseenter', () => { st.previaHover = { id, mostrar }; mostrar(); clearInterval(vigia); vigia = setInterval(() => { if (!alvo.isConnected || !alvo.matches(':hover')) tirar(); }, 400); });
  alvo.addEventListener('mouseleave', tirar);
}
function pararNativo() {
  st.gerNativo = (st.gerNativo || 0) + 1;
  fecharPreviaNativa();
  if (st.nativo?.compartilhando) { registrar('info', 'live terminou'); som('liveFim'); }
  st.nativo = null;
  st.viaDireta?.clear(); // quem assistia por caminho direto: a próxima live conta de novo
  st.soAudio = false;
  clearInterval(st.previaTimer); st.minhaPrevia = null;
  invoke('parar_captura').catch(() => {});
  for (const par of st.pares.values()) enviarEstado(par);
  anunciar();
  atualizarMidia();
  render();
}

/** "80%" ao lado da barra de volume, atualiza enquanto arrasta. */
function grupoVolume(vol) {
  const g = el('span', 'vol-grupo');
  const b = el('button', 'vol-btn'); b.type = 'button';
  const desliza = el('span', 'vol-desliza');
  desliza.append(vol, porcento(vol));
  const icon = () => { const mudo = +vol.value === 0; b.replaceChildren(icone(mudo ? 'somPcOff' : 'volume', 'vol-ic')); b.title = mudo ? 'Ativar som' : 'Silenciar'; b.setAttribute('aria-label', b.title); };
  b.onclick = () => {
    if (+vol.value > 0) { vol._antes = vol.value; vol.value = 0; } else vol.value = vol._antes > 0 ? vol._antes : 100;
    vol.dispatchEvent(new Event('input'));
  };
  vol.addEventListener('input', icon);
  icon();
  g.append(b, desliza);
  return g;
}
function porcento(vol) {
  const p = el('span', 'vol-pct', `${vol.value}%`);
  vol.addEventListener('input', () => { p.textContent = `${vol.value}%`; });
  return p;
}

function criarTileAviso({ par }) {
  const box = el('div', 'tela tela-aviso');
  const ver = st.presenca.get(par.id)?.ver;
  const txt = el('div', 'aviso-live');
  txt.append(el('b', '', `Live de ${par.nome}`), el('span', '', `Versão diferente${ver ? ` (${ver})` : ''}. Para assistir, os dois precisam estar na mesma versão.`));
  const rot = el('div', 'tela-rotulo', par.nome);
  box.append(txt, rot);
  box._rotulo = rot; box._par = par;
  $('telas').append(box);
  return box;
}

/** Alguém abriu uma live: um cartão com "Assistir" (a live só é baixada depois do clique). */
function criarTileConvite({ par, base }) {
  const box = el('div', 'tela tela-convite');
  const meio = el('div', 'convite-live');
  const av = avatar({ ...(st.presenca.get(par.id) || {}), id: par.id, nome: par.nome, cor: par.cor }, 'g');
  const bt = el('button', 'btn primario', 'Assistir'); bt.type = 'button';
  bt.onclick = () => { st.assistindo.add(base); st.ocultas.delete(base); st.dispensadas.delete(base); som('abrir'); atualizarMidia(); renderOcultas(); };
  const selo = el('span', 'selo-vivo', 'AO VIVO');
  meio.append(av, el('b', '', par.nome), selo, bt);
  const rot = el('div', 'tela-rotulo', par.nome);
  // a prévia de quem transmite atrás do cartão (a mesma do mouse em cima do AO VIVO), atualizada pelo rótulo
  const capa = el('img', 'convite-capa'); capa.alt = ''; capa.draggable = false; capa.hidden = true;
  box._previa = () => { const img = previaDe(st.presenca.get(par.id)); if (img && capa.src !== img) { capa.src = img; capa.hidden = false; } };
  box._previa();
  const x = botaoFecharPrevia(() => { st.ocultas.add(base); st.dispensadas.add(base); som('fechar'); atualizarMidia(); renderOcultas(); });
  box.append(capa, meio, rot, x);
  box._rotulo = rot; box._par = par; box._base = base;
  $('telas').append(box);
  return box;
}

// icValido: em atividade.js
/** Ícone do programa (o PNG que o Rust tirou do .exe) ou, sem ele, a bolinha com um ícone do app. */
function iconeApp(png, ic = 'musica') {
  if (!icValido(png)) { const o = el('span', 'orbe-modo'); o.append(icone(ic)); return o; }
  const img = el('img', 'icone-app'); img.src = png; img.alt = ''; img.draggable = false;
  return img;
}
/** Cor que mais aparece no ícone (sem os cinzas): o verde do Spotify, o vermelho do YouTube... */
const coresIcone = new Map();
function corDoIcone(png) {
  if (coresIcone.has(png)) return Promise.resolve(coresIcone.get(png));
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data; let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        if (d[i + 3] < 200 || mx - mn < 50 || mx < 60) continue; // transparente, cinza ou escuro demais
        r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++;
      }
      const cor = n > 8 ? `rgb(${Math.round(r / n)}, ${Math.round(gg / n)}, ${Math.round(b / n)})` : null;
      coresIcone.set(png, cor); ok(cor);
    };
    img.onerror = () => ok(null);
    img.src = png;
  });
}
/** Live só de áudio: no lugar da imagem, um cartão com o ícone e o nome do que está tocando, na cor do programa. */
function marcarSoAudio(box) {
  const nome = box._par ? box._par.remoto?.soAudio : st.soAudio ? st.fonteSel?.nomeAudio || 'Som do PC' : null;
  const png = box._par ? box._par.remoto?.soAudioIc : st.fonteSel?.iconeAudio;
  box.classList.toggle('so-audio', !!nome);
  let c = box.querySelector('.audio-cartao');
  if (!nome) { c?.remove(); return; }
  if (!c) {
    c = el('div', 'audio-cartao');
    c.append(el('span', 'audio-ic'), el('b', 'audio-nome'));
    box.prepend(c);
    ondasAudio(box, c);
  }
  if (c._png !== (png || null)) {
    c._png = png || null;
    const ic = iconeApp(png); ic.classList.add('grande');
    c.querySelector('.audio-ic').replaceChildren(ic);
    c.style.removeProperty('--cor-app');
    if (icValido(png)) corDoIcone(png).then((cor) => { if (cor && c._png === png) c.style.setProperty('--cor-app', cor); });
  }
  c.querySelector('.audio-nome').textContent = nome;
  c.title = nome;
}
/** Ondas da live só de áudio, no jeito das mensagens de voz. Seguem o som de verdade (30 qps, só enquanto o cartão existe);
 *  na sua própria prévia não há som tocando: ficam paradas. */
function ondasAudio(box, c) {
  const cv = el('canvas', 'audio-ondas'); c.append(cv);
  const g = cv.getContext('2d'), dados = new Uint8Array(32), BARRAS = 28, alt = new Float32Array(BARRAS);
  // tamanho e cor guardados: ler a página a cada quadro (getBoundingClientRect, getComputedStyle) custava mais que desenhar
  let W = 0, H = 0, cor = '', corEm = 0, quieto = 0;
  const ro = new ResizeObserver(() => { const dpr = devicePixelRatio || 1; W = Math.round(cv.clientWidth * dpr); H = Math.round(cv.clientHeight * dpr); if (W && cv.width !== W) { cv.width = W; cv.height = H; } });
  ro.observe(cv);
  const desenhar = (an) => {
    if (!W) return false;
    if (an) an.getByteFrequencyData(dados);
    const agora = performance.now();
    if (!cor || agora - corEm > 2000) { cor = getComputedStyle(cv).color; corEm = agora; } // tema trocado aparece em até 2 s
    const passo = W / BARRAS, larg = Math.max(2, passo * 0.55);
    let mexeu = false;
    g.clearRect(0, 0, W, H);
    g.fillStyle = cor;
    for (let i = 0; i < BARRAS; i++) {
      // espelhado a partir do meio: graves no centro, agudos nas pontas
      const k = Math.abs(i - (BARRAS - 1) / 2) / (BARRAS / 2), v = an ? dados[Math.min(31, Math.floor(k * 22))] / 255 : 0.12 + 0.08 * Math.sin(i * 0.9);
      const d = (v - alt[i]) * 0.5; alt[i] += d; if (Math.abs(d) > .002) mexeu = true;
      const bh = Math.max(larg, alt[i] * H * 0.95);
      g.beginPath(); g.roundRect(i * passo + (passo - larg) / 2, (H - bh) / 2, larg, bh, larg / 2); g.fill();
    }
    return mexeu;
  };
  const passo = () => {
    if (!cv.isConnected || !box.classList.contains('so-audio')) { ro.disconnect(); return; }
    const an = box._visor?.analisador?.();
    // sem som (ainda) ou em silêncio: devagar; tocando: 30 qps
    const mexeu = desenhar(an || null);
    quieto = mexeu ? 0 : quieto + 1;
    const espera = !an ? 500 : quieto > 15 ? 250 : 33;
    setTimeout(() => requestAnimationFrame(passo), espera);
  };
  requestAnimationFrame(passo);
}
function criarTileNativo({ par, ip, porta, chave, diretos = [] }) {
  const box = el('div', 'tela');
  // na sua própria prévia o som não toca (você já está ouvindo o seu PC). Só IPv6: só por UDP.
  const visor = criarVisor(ip, porta, !!par, chave, ip.includes(':') || (!!par?.remoto?.udp && eu.liveUdp !== false), diretos);
  box.append(visor.canvas);
  const rot = el('div', 'tela-rotulo', par ? par.nome : 'Você');
  box.append(rot);
  box._rotulo = rot; box._par = par; box._visor = visor; box._criado = Date.now();
  visor.aoMudarTamanho = (w, h) => proporcaoTela(box, w, h);
  marcarSoAudio(box);
  const ctrl = el('div', 'tela-ctrl');
  if (par) {
    const vol = el('input');
    vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = st.volumesTela[par.id] ?? 100;
    vol.title = 'Volume do som da transmissão';
    visor.definirVolume(volumeVisor(par.id));
    vol.oninput = () => { st.volumesTela[par.id] = +vol.value; visor.definirVolume(volumeVisor(par.id)); guardarVolumeTela(par.id, +vol.value); };
    ctrl.append(grupoVolume(vol));
  }
  const fs = el('button', 'icone'); fs.append(icone('telaCheia'));
  fs.type = 'button'; fs.title = 'Tela cheia';
  fs.onclick = () => alternarTelaCheia(box);
  box.ondblclick = () => alternarTelaCheia(box);
  ctrl.append(fs);
  box.append(ctrl);
  $('telas').append(box);
  return box;
}

/** Números da sua live: o que aparece na barra e os detalhes ao passar o mouse. */
function numerosLive() {
  if (st.nativo?.compartilhando) {
    const d = st.nativoInfo, i = d?.info;
    // todo mundo na sala recebe a transmissão; o servidor conta também a sua própria prévia
    const ips = Array.isArray(d?.ips) ? new Set(d.ips) : null;
    const viaRepasse = new Set(Object.keys(st.planoRep?.via || {}));
    // quem assiste direto (IPv6 ou IPv4 da internet) aparece pelo endereço da internet
    const quem = ips ? [...st.pares.values()].filter((p) => ips.has(p.ip) || viaRepasse.has(p.id) || [...ips].some((ip) => st.viaDireta?.get(ip) === p.id)) : [];
    const assistindo = ips ? quem.length : Math.min(st.pares.size, Math.max(0, (d?.espectadores || 0) - 1));
    const detalhes = [];
    if (st.soAudio) detalhes.push(['Transmitindo', st.fonteSel?.nomeAudio || 'Som do PC']);
    else if (i) detalhes.push(['Captura', `${i.largura}×${i.altura} · ${fmt(i.fps_medido, 0)} qps`], ['Placa de vídeo', i.placa || '?']);
    if (d?.descartes) detalhes.push(['Quadros descartados', String(d.descartes)]);
    return { upload: (i?.mbps_medido || 0) * assistindo, assistindo, quem, detalhes };
  }
  let up = 0, enc = null;
  for (const par of st.pares.values()) if (par.stats?.envio) { up += par.stats.envio.mbps || 0; enc ||= par.stats.envio; }
  const v = st.tela?.getVideoTracks()[0]?.getSettings() || {};
  const detalhes = [['Captura', `${v.width || '–'}×${v.height || '–'} · ${Math.round(v.frameRate || 0)} qps`]];
  if (enc) {
    detalhes.push(['Enviando', `${enc.w || '–'}×${enc.h || '–'} · ${enc.fps ?? '–'} qps`]);
    detalhes.push(['Codificador', `${enc.codec || '?'} · ${enc.hw === true ? 'placa de vídeo' : enc.hw === false ? 'processador' : '?'}`]);
    if (enc.lim && enc.lim !== 'none') detalhes.push(['Limite', { bandwidth: 'conexão', cpu: 'processador' }[enc.lim] || enc.lim]);
  }
  return { upload: up, assistindo: st.pares.size, quem: [...st.pares.values()], detalhes };
}

async function aplicarCapturaPrevia() {
  if (st.nativo) { await iniciarCapturaNativa(); renderOpcoesTela(); return; }
  const v = st.previa?.getVideoTracks()[0];
  if (!v) return;
  try { await v.applyConstraints(restricoesCaptura()); } catch (e) { console.warn('applyConstraints', e); }
  renderOpcoesTela();
}

function comecarTela() {
  const s = st.previa;
  st.previa = null;
  $('previa').srcObject = null;
  if (!s || !st.sala) { pararStream(s); return; }
  const v = s.getVideoTracks()[0];
  if (v.readyState !== 'live') { pararStream(s); return; } // o som do PC ficava capturando
  v.onended = () => pararTela();
  s.getAudioTracks().forEach((t) => (t.enabled = st.somPc));
  st.tela = s;
  for (const par of st.pares.values()) adicionarTela(par);
  registrar('info', `live começou: ${eu.qualidade} ${eu.fps} qps (modo navegador)`);
  som('live');
  anunciar();
  atualizarMidia();
  render();
}

function pararTela() {
  if (st.nativo) { pararNativo(); return; }
  if (!st.tela) return;
  st.tela.getTracks().forEach((t) => { t.onended = null; t.stop(); });
  st.tela = null;
  som('liveFim');
  for (const par of st.pares.values()) {
    par.sTelaV?.replaceTrack(null).catch(() => {});
    par.sTelaA?.replaceTrack(null).catch(() => {});
    enviarEstado(par);
  }
  anunciar();
  atualizarMidia();
  render();
}

// ------------------------------------------------------------ áudio e vídeo na tela
/** Tudo o que deveria estar tocando/aparecendo agora (vozes, lives e câmeras), por chave. */
// ------------------------------------------------------------ live repassada
// Com 3 ou mais assistindo, quem transmite escolhe um repassador (o de menor ping, com versão que repassa).
// Ele recebe a live uma vez e reenvia para até 2 pessoas; quem transmite manda uma cópia a menos por pessoa.
// O repassador assiste pelo próprio repasse. Saiu o repassador: o plano muda e todos voltam para a origem.
const REPASSE_A_PARTIR = 3, POR_REPASSADOR = 2;
function planoValido(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.relays)) return null;
  const relays = p.relays.filter((x) => typeof x === 'string' && x.length <= 64).slice(0, 4);
  const via = {};
  for (const [k, v] of Object.entries(p.via || {}).slice(0, 32)) if (typeof k === 'string' && k.length <= 64 && relays.includes(v)) via[k] = v;
  return relays.length ? { relays, via } : null;
}
function planejarRepasse() {
  let plano = null;
  // o repasse vai pelo Radmin: só quando não há caminho direto (sem IPv6 e sem IPv4 pelo STUN neste PC). Com caminho
  // direto, quem assiste nem usa o repasse (teste de 09/12 com 4 cópias: o repassador puxava uma cópia da live à toa)
  const direto = eu.conexao !== 'radmin' && (st.nativo?.ip4 || st.nativo?.ip6);
  if (st.nativo?.compartilhando && eu.repassar !== false && eu.conexao !== 'ipv6' && !direto) {
    const conectados = [...st.pares.values()].filter((p) => p.pc.connectionState === 'connected');
    if (conectados.length >= (window.__repasseMin || REPASSE_A_PARTIR)) {
      // quem também está transmitindo não repassa: o upload dele já está ocupado (quem assistia pelo PC de quem transmitia outra live via tudo ruim)
      const podem = conectados.filter((p) => p.remoto.rep && !p.remoto.transmitindo && !p.instavel && p.stats?.ms != null).sort((a, b) => a.stats.ms - b.stats.ms);
      const atual = st.planoRep?.relays[0];
      const relay = podem.find((p) => p.id === atual) || podem[0];
      if (relay) {
        plano = { relays: [relay.id], via: {} };
        // só manda gente para o repasse depois que ele avisou a porta (está de pé)
        if (relay.remoto.repasse) {
          const outros = conectados.filter((p) => p !== relay && p.remoto.rep).sort((a, b) => (b.stats?.ms ?? 999) - (a.stats?.ms ?? 999));
          for (const p of outros.slice(0, POR_REPASSADOR)) plano.via[p.id] = relay.id;
        }
      }
    }
  }
  if (JSON.stringify(plano) === JSON.stringify(st.planoRep || null)) return;
  st.planoRep = plano;
  if (plano) registrar('info', `live: repasse por ${st.pares.get(plano.relays[0])?.nome} para ${Object.keys(plano.via).length} pessoa(s)`);
  for (const par of st.pares.values()) enviarEstado(par);
}
/** Sou repassador da live de alguém? Liga ou desliga o repasse deste PC. */
async function garantirRepasse() {
  // transmitindo também: não repassa (vale mesmo quando quem pede tem versão antiga e me escolheu)
  const origem = transmitindo() ? null : [...st.pares.values()].find((p) => p.remoto.transmitindo && p.remoto.nativa && p.remoto.chave && p.remoto.plano?.relays.includes(eu.id));
  const chaveOrigem = origem ? `${origem.ip}:${origem.remoto.nativa}:${origem.remoto.chave}` : null;
  if (chaveOrigem === (st.meuRepasse?.origem || null) && !(st.meuRepasse?.falhou && Date.now() > st.meuRepasse.ate)) return;
  if (!origem) {
    st.meuRepasse = null;
    invoke('parar_repasse').catch(() => {});
    registrar('info', 'live: parei de repassar');
  } else {
    st.meuRepasse = { origem: chaveOrigem };
    try {
      const r = await invoke('repassar_live', { ip: origem.ip, porta: origem.remoto.nativa, chave: origem.remoto.chave });
      // parou (ou trocou de origem) enquanto ligava: a ordem de ligar e desligar no Rust não é garantida, desliga de novo
      if (st.meuRepasse?.origem !== chaveOrigem) { invoke('parar_repasse').catch(() => {}); return; }
      Object.assign(st.meuRepasse, { porta: r.porta, chave: r.chave });
      registrar('info', `live: repassando a de ${origem.nome}`);
    } catch (e) {
      // não deu (sem Radmin, porta ocupada...): espera 30 s antes de tentar essa origem de novo (antes tentava sem parar)
      registrar('aviso', 'repasse: ' + e);
      if (st.meuRepasse?.origem === chaveOrigem) st.meuRepasse = { origem: chaveOrigem, falhou: true, ate: Date.now() + 30000 };
      st.repasseFalhou = Date.now() + 60000;
      for (const par of st.pares.values()) enviarEstado(par);
      return;
    }
  }
  for (const par of st.pares.values()) enviarEstado(par);
  atualizarMidia();
}
/** De onde eu assisto a live dessa pessoa: o próprio repasse, o de um amigo, ou direto dela. */
function origemDaLive(par) {
  // só IPv6 e quem transmite não tem IPv6: não há por onde assistir (antes abria ws://:porta, que dava erro e parava a sala)
  if (usarIpv6(par)) return par.remoto.nativa6 ? { ip: par.remoto.nativa6, porta: par.remoto.nativa, chave: par.remoto.chave, via: '', ipv6: true } : null;
  // Automática: tenta direto (IPv6, depois IPv4 furando o NAT), sem o túnel do Radmin; o Radmin fica de reserva
  if (eu.conexao !== 'radmin') {
    const diretos = [];
    if (par.remoto.nativa6 && st.rede.ip6) diretos.push({ ip: par.remoto.nativa6, porta: par.remoto.nativa });
    if (par.remoto.nativa4) diretos.push(par.remoto.nativa4);
    if (diretos.length) return { ip: par.ip, porta: par.remoto.nativa, chave: par.remoto.chave, via: '', diretos };
  }
  const plano = par.remoto.plano;
  if (plano?.relays.includes(eu.id) && st.meuRepasse?.porta) return { ip: st.rede.ip, porta: st.meuRepasse.porta, chave: st.meuRepasse.chave, via: 'eu' };
  const rid = plano?.via?.[eu.id];
  const relay = rid && st.pares.get(rid);
  if (relay?.remoto.repasse) return { ip: relay.ip, porta: relay.remoto.repasse.porta, chave: relay.remoto.repasse.chave, via: rid };
  return { ip: par.ip, porta: par.remoto.nativa, chave: par.remoto.chave, via: '' };
}

function quererMidia() {
  const quer = new Map();
  for (const par of st.pares.values()) {
    for (const s of par.streams.values()) {
      const vivo = s.getTracks().some((t) => t.readyState === 'live');
      if (!vivo) continue;
      if (s.getVideoTracks().length) {
        if (par.remoto.cam && s.id === par.remoto.cam) quer.set(`c:${par.id}:${par.g}:${s.id}`, { tipo: 'cam', s, par });
        else if (par.remoto.transmitindo) quer.set(`t:${par.id}:${par.g}:${s.id}`, { tipo: 'tela', s, par });
      } else {
        quer.set(`a:${par.id}:${par.g}:${s.id}`, { tipo: 'voz', s, par });
      }
    }
  }
  if (st.tela) quer.set('t:eu', { tipo: 'tela', s: st.tela, par: null });
  if (st.cam) quer.set('c:eu', { tipo: 'cam', s: st.cam, par: null });
  if (tocadorNoPalco()) quer.set('m:tocador', { tipo: 'tocador' });
  for (const par of st.pares.values()) {
    // versão antiga (não manda o código da live): no lugar da live, um aviso
    if (par.remoto.transmitindo && par.remoto.nativa && !par.remoto.chave) quer.set(`x:${par.id}:${par.g}`, { tipo: 'aviso', par });
    if (par.remoto.transmitindo && par.remoto.nativa && par.remoto.chave) {
      const o = origemDaLive(par);
      if (!o) continue;
      quer.set(`n:${par.id}:${par.g}:${o.ip}:${o.porta}:${o.chave}`, { tipo: 'nativo', par, ip: o.ip, diretos: o.diretos || [], porta: o.porta, chave: o.chave });
    }
  }
  if (st.nativo?.compartilhando) quer.set('n:eu', { tipo: 'nativo', par: null, ip: st.nativo.ip, porta: st.nativo.porta, chave: st.nativo.chave });
  return quer;
}

/** AO VIVO na lista de salas: abre a live dessa pessoa (entra na sala antes, se precisar). */
function assistirLive(salaId, salaNome, id) {
  st.querAssistir = id; st.querAssistirAte = Date.now() + 60e3; // se não entrar na sala, o pedido não fica valendo para depois
  // escondida ou em outra janela: volta para a sala
  for (const b of [...st.ocultas]) if (b.split(':')[1] === id) st.ocultas.delete(b);
  for (const b of [...st.dispensadas]) if (b.split(':')[1] === id) st.dispensadas.delete(b);
  for (const b of [...st.destacadas.keys()]) if (b.split(':')[1] === id) trazerDeVolta(b);
  // vendo outra coisa (início, mensagens, uma conversa): vai para a sala, onde a live aparece
  const irParaSala = () => { if (st.modoMsgs) sairMensagens(); else if (st.dm || st.verSala) { st.dm = null; st.verSala = null; render(); } };
  if (noInicio) entrarNoServidor(irParaSala); else irParaSala();
  // o meio (onde a live aparece) recolhido: abria a live escondida e parecia que o clique não fazia nada
  if (st.meioFechado) { st.meioFechado = false; aplicarColunas(); renderTrilhos(); }
  if (st.sala !== salaId) { entrarSala(salaId, salaNome); return; }
  // a live dessa pessoa ainda não chegou por aqui: diz o que está acontecendo, pede o estado dela de novo e,
  // sem conexão, tenta reconectar (o pedido de assistir vale por 60 s: a live abre assim que chegar)
  const par = st.pares.get(id);
  registrar('info', `AO VIVO de ${id.slice(0, 8)}: conexão ${par?.pc.connectionState || 'nenhuma'}, canal ${par?.dc?.readyState || '-'}, live ${par?.remoto?.chave ? 'sim' : 'não'}`);
  if (!par?.remoto?.chave) {
    aviso(`Conectando à live de ${st.presenca.get(id)?.nome || par?.nome || '…'}`);
    if (par?.dc?.readyState === 'open') enviarEstado(par, true);
    else if (par && par.pc.connectionState !== 'connected') { try { par.pc.restartIce(); } catch {} }
    else if (!par) reconciliar();
  }
  atualizarMidia(); renderOcultas();
  const base = [...quererMidia().keys()].map(baseTela).find((b) => /^[nt]:/.test(b) && b.split(':')[1] === id);
  if (base && st.midia.size > 1 && st.foco !== base) focar(base); // com mais de uma tela, já em destaque
}
function atualizarMidia() {
  garantirRepasse();
  const quer = quererMidia();
  // o que você escondeu ou levou para outra janela não aparece aqui (e a live escondida nem é baixada)
  for (const [k, q] of [...quer]) {
    const b = baseTela(k);
    if (k.startsWith('a:') || !(st.ocultas.has(b) || st.destacadas.has(b))) continue;
    quer.delete(k);
    // saiu da live de alguém: no lugar, o cartão com a prévia dela e "Assistir" (o X tira o cartão também)
    if (/^[nt]:/.test(k) && q.par && st.ocultas.has(b) && !st.destacadas.has(b) && !st.dispensadas.has(b)) quer.set('v:' + q.par.id, { tipo: 'convite', par: q.par, base: b });
  }
  // live de outra pessoa só abre com um clique (a não ser com "Abrir lives sozinho"): até lá, um cartão no lugar, e nada é baixado
  if (eu.liveAuto !== true) for (const [k, q] of [...quer]) {
    if (/^[nt]:/.test(k) && q.par && st.querAssistir === q.par.id && Date.now() < (st.querAssistirAte || 0)) { st.assistindo.add(baseTela(k)); st.querAssistir = null; }
    // já assistia essa pessoa nesta sala: a live dela fechou e abriu de novo (ou mudou de jeito), abre sozinha
    if (/^[nt]:/.test(k) && q.par && st.assistindoIds.has(q.par.id)) st.assistindo.add(baseTela(k));
    if (/^[nt]:/.test(k) && q.par && st.assistindo.has(baseTela(k))) st.assistindoIds.add(q.par.id);
    if (!/^[nt]:/.test(k) || !q.par || st.assistindo.has(baseTela(k))) continue;
    quer.delete(k);
    if (!st.dispensadas.has(baseTela(k))) quer.set('v:' + q.par.id, { tipo: 'convite', par: q.par, base: baseTela(k) });
  }

  for (const [k, e] of st.midia) {
    if (!quer.has(k)) { e._visor?.fechar(); e._fecharAudio?.(); e.remove(); st.midia.delete(k); }
  }
  for (const [k, q] of quer) {
    if (st.midia.has(k)) { if (q.tipo === 'nativo') marcarSoAudio(st.midia.get(k)); continue; }
    const e = q.tipo === 'tela' ? criarTile(q) : q.tipo === 'nativo' ? criarTileNativo(q) : q.tipo === 'aviso' ? criarTileAviso(q) : q.tipo === 'convite' ? criarTileConvite(q) : q.tipo === 'cam' ? criarTileCam(q) : q.tipo === 'tocador' ? criarTileTocador() : criarAudio(q);
    if (q.tipo !== 'voz') enfeitarTela(e, k);
    st.midia.set(k, e);
    // a live abre como uma cortina, do centro para os lados
    if (q.tipo !== 'voz') UI.animar(e, [{ clipPath: 'inset(0 50% 0 50% round 12px)', opacity: 0.4 }, { clipPath: 'inset(0 0 0 0 round 12px)', opacity: 1 }], { duration: 480, easing: UI.SUAVE });
  }
  aplicarFoco();
  renderOcultas();
  $('divisor-telas').classList.toggle('oculto', !$('telas').children.length);
}

/** Volume da live de cada pessoa fica guardado (100% não precisa). */
function guardarVolumeTela(id, v) {
  if (!idOk(id)) return;
  if (v >= 100) delete eu.volTela[id]; else eu.volTela[id] = v;
  salvarEmBreve();
}
/** Volume de quem fala: até 100% no próprio áudio; acima disso (até 200%) passa por um ganho (o áudio fica mudo, só mantendo o som vivo). */
let ctxVozes = null, vozesComGanho = 0;
function aplicarVolumePar(a) {
  const id = a.dataset.par, v = st.volumes[id] ?? 100, mudo = st.surdo || st.silenciados.has(id);
  if (v > 100 && !a._ganho && a.srcObject) {
    try {
      if (!ctxVozes) { ctxVozes = new AudioContext({ latencyHint: 'interactive' }); if (eu.saida) ctxVozes.setSinkId?.(eu.saida).catch(() => {}); }
      ctxVozes.resume().catch(() => {});
      const src = ctxVozes.createMediaStreamSource(a.srcObject), g = ctxVozes.createGain();
      src.connect(g); g.connect(ctxVozes.destination);
      vozesComGanho++;
      a._ganho = g; a._fecharAudio = () => { if (!a._ganho) return; a._ganho = null; try { src.disconnect(); g.disconnect(); } catch {} if (--vozesComGanho <= 0) { vozesComGanho = 0; ctxVozes.suspend().catch(() => {}); } };
    } catch (e) { registrar('aviso', 'volume acima de 100%: ' + e); }
  }
  if (a._ganho) { a.muted = true; a.volume = 1; a._ganho.gain.value = mudo ? 0 : v / 100; }
  else { a.muted = mudo; a.volume = Math.min(1, v / 100); }
}
function criarAudio({ s, par }) {
  const a = el('audio');
  a.autoplay = true;
  a.srcObject = s;
  if (eu.saida) a.setSinkId?.(eu.saida).catch(() => {});
  a.dataset.par = par.id;
  aplicarVolumePar(a);
  $('audios').append(a);
  a.play().catch(() => {});
  medir('par:' + par.id, s);
  return a;
}

function criarTile({ s, par }) {
  const box = el('div', 'tela');
  const v = el('video');
  v.autoplay = true; v.playsInline = true; v.srcObject = s;
  if (!par || st.surdo || st.silenciados.has(par.id)) v.muted = true;
  if (par) v.volume = Math.min(1, (st.volumesTela[par.id] ?? 100) / 100);
  if (eu.saida) v.setSinkId?.(eu.saida).catch(() => {});
  box.append(v);
  const rot = el('div', 'tela-rotulo', par ? par.nome : 'Você (prévia)');
  box.append(rot);
  box._rotulo = rot; box._par = par; box._video = v;
  v.addEventListener('resize', () => proporcaoTela(box, v.videoWidth, v.videoHeight));
  const ctrl = el('div', 'tela-ctrl');
  if (par && s.getAudioTracks().length) {
    const vol = el('input');
    vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = st.volumesTela[par.id] ?? 100;
    vol.title = 'Volume do som da transmissão';
    vol.oninput = () => { v.volume = vol.value / 100; st.volumesTela[par.id] = +vol.value; guardarVolumeTela(par.id, +vol.value); };
    ctrl.append(grupoVolume(vol));
  }
  const fs = el('button', 'icone'); fs.append(icone('telaCheia'));
  fs.type = 'button'; fs.title = 'Tela cheia';
  fs.onclick = () => alternarTelaCheia(box);
  box.ondblclick = () => alternarTelaCheia(box);
  ctrl.append(fs);
  box.append(ctrl);
  $('telas').append(box);
  v.play().catch(() => {});
  return box;
}

async function alternarTelaCheia(box) {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await box.requestFullscreen();
  } catch (e) { console.warn(e); }
}
document.addEventListener('fullscreenchange', () => {
  T.window.getCurrentWindow().setFullscreen(!!document.fullscreenElement).catch(() => {});
});

// indicador de quem está falando
function medir(chave, stream) {
  if (st.medidores.has(chave) || !stream.getAudioTracks().length) return;
  try {
    st.audioCtx ||= new AudioContext();
    st.audioCtx.resume().catch(() => {});
    const src = st.audioCtx.createMediaStreamSource(stream);
    const an = st.audioCtx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    st.medidores.set(chave, { src, an, buf: new Float32Array(an.fftSize), falando: false });
    relogioVolumes ||= setInterval(medirVolumes, 120); // só existe enquanto há alguém para medir
  } catch (e) { console.warn('medidor', e); }
}
function pararMedidor(chave) {
  const m = st.medidores.get(chave);
  if (m) { try { m.src.disconnect(); } catch {} st.medidores.delete(chave); }
  if (!st.medidores.size && relogioVolumes) { clearInterval(relogioVolumes); relogioVolumes = null; medirVolumes(); }
  // ninguém para medir e microfone fechado: o áudio do app para (a linha de áudio do Windows ficava rodando à toa depois da sala)
  if (!st.medidores.size && !st.micGraph) st.audioCtx?.suspend().catch(() => {});
}
let relogioVolumes = null;
function medirVolumes() {
  for (const m of st.medidores.values()) {
    m.an.getFloatTimeDomainData(m.buf);
    let s = 0;
    for (const x of m.buf) s += x * x;
    const rms = Math.sqrt(s / m.buf.length);
    m.falando = rms > 0.015;
    // quanto mais alto, mais o anel cresce (em 6 degraus: o estilo só muda quando o degrau muda)
    m.nivel = Math.min(5, Math.round(Math.sqrt(Math.max(0, rms - 0.015) / 0.12) * 5));
  }
  for (const [id, card] of st.membros) {
    const m = st.medidores.get(id === eu.id ? 'eu' : 'par:' + id);
    // você mudo não acende; com o som desligado (ou a pessoa silenciada só para você), os outros também não: você não está ouvindo
    const calado = id === eu.id ? st.mudo : st.surdo || st.silenciados.has(id);
    const falandoAgora = !!m?.falando && !calado;
    // segura aceso um instante entre as palavras (sem isso, a borda verde piscava)
    if (falandoAgora) card._ultFala = performance.now();
    const falando = falandoAgora || (!calado && performance.now() - (card._ultFala || 0) < 400);
    card._avatar.classList.toggle('falando', falando);
    const nivel = falandoAgora ? m.nivel / 5 : 0;
    if (card._nivel !== nivel) { card._nivel = nivel; card._avatar.style.setProperty('--nivel', nivel); }
    card.classList.toggle('falando', falando);
    // 'falou' segura 1,5 s depois de parar: a voz liga e desliga entre as palavras, e a fotinha sobre a live piscava
    if (falando) { clearTimeout(card._tFalou); card._tFalou = null; card.classList.add('falou'); }
    else if (card.classList.contains('falou') && !card._tFalou) card._tFalou = setTimeout(() => { card._tFalou = null; card.classList.remove('falou'); }, 1500);
    // aura em todo lugar onde a pessoa aparece (lista de salas, online, Início...), só quando muda
    if (card._falando !== falando) {
      card._falando = falando;
      for (const a of document.querySelectorAll(`.sala-membros .avatar[data-fala="${CSS.escape(id)}"]`)) a.classList.toggle('falando', falando); // o anel fica só na sala de voz
    }
    sobreporFalando(id, falando);
  }
  // fora de sala (ou sem ninguém medindo): nenhuma aura fica acesa
  if (!st.sala) { for (const a of document.querySelectorAll('.avatar.falando[data-fala]')) a.classList.remove('falando'); falandoAgora.clear(); }
}

// ------------------------------------------------------------ estatísticas
async function coletar(par) {
  if (par.pc.connectionState === 'closed') return;
  const r = await par.pc.getStats();
  let pair = null;
  r.forEach((s) => { if (s.type === 'transport' && s.selectedCandidatePairId) pair = r.get(s.selectedCandidatePairId); });
  if (!pair) r.forEach((s) => { if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') pair = s; });
  const info = { rota: null, ms: null, endereco: null, envio: null, receb: null };
  if (pair) {
    const l = r.get(pair.localCandidateId), rm = r.get(pair.remoteCandidateId);
    info.rota = l?.candidateType === 'relay' || rm?.candidateType === 'relay' ? 'relay' : 'direta';
    info.endereco = rm?.address || rm?.ip || null;
    info.caminho = caminhoDe(info.endereco);
    if (pair.currentRoundTripTime != null) info.ms = Math.round(pair.currentRoundTripTime * 1000);
  }
  // a câmera vai e vem pelo mesmo par: os números da live são só os da tela (antes, o último lido ganhava)
  let camMid = null, camTrilha = null;
  try { camMid = par.sCam ? par.pc.getTransceivers().find((x) => x.sender === par.sCam)?.mid ?? null : null; } catch {}
  if (par.remoto?.cam) camTrilha = par.streams.get(par.remoto.cam)?.getVideoTracks()[0]?.id || null;
  r.forEach((s) => {
    if (s.type === 'outbound-rtp' && s.kind === 'video' && (camMid == null || s.mid !== camMid)) {
      info.envio = {
        bytes: s.bytesSent, t: s.timestamp, w: s.frameWidth, h: s.frameHeight, fps: s.framesPerSecond,
        enc: s.encoderImplementation, hw: s.powerEfficientEncoder, lim: s.qualityLimitationReason,
        codec: r.get(s.codecId)?.mimeType?.replace('video/', ''),
      };
    }
    if (s.type === 'inbound-rtp' && s.kind === 'video' && (s.bytesReceived || 0) > 0 && (!camTrilha || s.trackIdentifier !== camTrilha)) {
      info.receb = {
        bytes: s.bytesReceived, t: s.timestamp, w: s.frameWidth, h: s.frameHeight, fps: s.framesPerSecond,
        dec: s.decoderImplementation, hw: s.powerEfficientDecoder, codec: r.get(s.codecId)?.mimeType?.replace('video/', ''),
      };
    }
  });
  r.forEach((s) => { if (s.type === 'inbound-rtp' && s.kind === 'audio') info.audioBytes = s.bytesReceived || 0; });
  const ant = par.ultimo;
  // pacotes de voz chegando? (a voz manda pacotes até no silêncio)
  if (info.audioBytes == null || ant?.audioBytes == null || info.audioBytes > ant.audioBytes) par.vozChegouEm = Date.now();
  par.vozParada = par.pc.connectionState === 'connected' && Date.now() - (par.vozChegouEm || Date.now()) > 8000;
  for (const k of ['envio', 'receb']) {
    if (info[k] && ant?.[k] && info[k].t > ant[k].t) info[k].mbps = ((info[k].bytes - ant[k].bytes) * 8) / ((info[k].t - ant[k].t) / 1000) / 1e6;
  }
  par.ultimo = info;
  par.stats = info;
  // por onde a voz passa (o WebRTC testa todos os caminhos sozinho; com IPv6 dos dois lados, pode nem passar pelo Radmin).
  // No registro só o tipo, nunca o endereço (o relatório é copiado para outras pessoas).
  if (info.caminho && info.caminho !== par.caminho) { par.caminho = info.caminho; registrar('info', `voz com ${par.nome}: via ${info.caminho}`); }
  // ping dos últimos 10 s: variando muito = conexão instável (Radmin por TCP, Wi-Fi ruim, upload entupido)
  if (info.ms != null) { (par.pings ||= []).push(info.ms); if (par.pings.length > 10) par.pings.shift(); }
  const pg = par.pings || [];
  par.instavel = pg.length >= 5 && (Math.max(...pg) - Math.min(...pg) > 120 || Math.max(...pg) > 300);
  // congestionado: o ping parado bem acima do menor já visto (download/upload pesado enche a fila do roteador)
  if (info.ms != null) par.pingBase = Math.min(par.pingBase ?? info.ms, info.ms);
  par.congestionado = pg.length >= 5 && [...pg].slice(-5).sort((a, b) => a - b)[2] - par.pingBase > 70;
}

/** Ping alto com todo mundo ao mesmo tempo = a minha internet está ocupada: avisa (no máximo a cada 10 min). */
function verificarCongestao() {
  const pares = [...st.pares.values()].filter((p) => p.pc.connectionState === 'connected' && p.pingBase != null);
  const minha = pares.length >= 2 && pares.every((p) => p.congestionado);
  if (minha && Date.now() - (st.congestaoAviso || 0) > 600000) {
    st.congestaoAviso = Date.now();
    registrar('info', 'rede congestionada: ping alto com todos');
    aviso('Sua internet está congestionada. Pausar downloads ajuda.');
  }
}

/** Live por IPv6 da internet com essa pessoa: eu ou ela escolheu Conexão > Só IPv6. */
const usarIpv6 = (par) => eu.conexao === 'ipv6' || par?.remoto?.conexao === 'ipv6' || !!par?.ip?.includes(':');
// Só IPv6: ao começar a assistir, o Rust avisa daqui de onde vamos chamar; isso vai no estado para quem transmite,
// que manda uns pacotes para cá (o roteador dele passa a deixar entrar). Vale 20 s.
st.furos = new Map();
listen('furar-live', ({ payload: f }) => {
  const par = [...st.pares.values()].find((p) => p.remoto.chave === f.chave);
  if (!par || !f.ip) { if (!f.ip) registrar('aviso', 'live direta: sem endereço da internet neste PC'); return; }
  const furo = { ip: f.ip, porta: f.porta };
  st.furos.set(f.chave, furo);
  enviarEstado(par);
  // um pedido novo dentro dos 20 s renova o prazo (o tempo do anterior não apaga o novo)
  setTimeout(() => { if (st.furos.get(f.chave) === furo) { st.furos.delete(f.chave); enviarEstado(par); } }, 20000);
});

/** Tipo do caminho pelo endereço do outro lado: Radmin (26.x), IPv6, rede local ou internet (IPv4 público). */
function caminhoDe(ip) {
  if (!ip) return null;
  if (/^fdfd:/i.test(ip)) return 'Radmin'; // o Radmin também dá um IPv6 a cada PC (fdfd::1ad0:… = 26.208.…)
  if (ip.includes(':')) return /^fe80|^fd|^fc/i.test(ip) ? 'rede local' : 'IPv6';
  if (ip.startsWith('26.')) return 'Radmin';
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) || /^fd7a:115c:a1e0:/i.test(ip)) return 'Tailscale';
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) || ip.endsWith('.local')) return 'rede local';
  return 'internet';
}

/** Taxa automática da live: quem transmite manda uma cópia para cada espectador, e a internet de cada um aguenta
 *  um tanto. Se a fila de algum espectador descarta quadros ou o ping sobe (sinal de upload entupido), baixa 30%;
 *  8 s tranquilo, sobe 10% (até o teto da qualidade escolhida). Começa com cautela, conforme quantos assistem. */
/** HEVC só se eu (a prévia) e todos na sala decodificam: um que não decodifica não veria nada. */
function querHevc() {
  return suportaHevc && eu.hevc !== false && [...st.pares.values()].every((p) => p.remoto.hevc);
}
/** Entrou alguém sem HEVC: volta para H.264 na hora. Saiu: volta para HEVC depois de 5 s (não fica trocando). */
function conferirCodec() {
  if (!st.nativo?.compartilhando) return;
  const quer = querHevc();
  if (quer === st.hevcPedido) { st.hevcDesde = 0; return; }
  if (quer && (st.hevcDesde ||= Date.now()) > Date.now() - 5000) return;
  if (st.trocandoCodec) return; // a troca anterior ainda está abrindo: sem isso, cada tique recomeçava a captura
  st.trocandoCodec = true;
  iniciarCapturaNativa().finally(() => { st.trocandoCodec = false; });
}

/** A cada 30 s de live: quadros capturados, codificados e da sua prévia, com o RVC! em foco e fora de foco
 *  (09/12: "a prévia trava, com Alt+Tab fica fluido"; o registro diz de que lado é). */
function diagFoco() {
  const i = st.nativoInfo?.info;
  if (!st.nativo?.compartilhando || !i) { st.diagFoco = null; return; }
  const d = (st.diagFoco ||= { ini: Date.now(), sim: [0, 0, 0, 0], nao: [0, 0, 0, 0] });
  const previa = [...document.querySelectorAll('.tela')].find((b) => b._visor && !b._par)?._visor;
  const s = document.hasFocus() ? d.sim : d.nao;
  s[0]++; s[1] += i.capturados_por_s || 0; s[2] += i.fps_medido || 0; s[3] += previa?.fps || 0;
  if (Date.now() - d.ini < 30000) return;
  const txt = (n, s) => s[0] ? `${n} ${s[0]} s: captura ${Math.round(s[1] / s[0])}, codifica ${Math.round(s[2] / s[0])}, prévia ${Math.round(s[3] / s[0])} qps` : '';
  registrar('info', 'live: ' + [txt('em foco', d.sim), txt('fora de foco', d.nao)].filter(Boolean).join(' | '));
  st.diagFoco = null;
}

function ajustarTaxaLive() {
  const n = st.nativoInfo;
  // som em AAC só se todo mundo da sala toca AAC (versão antiga ouviria o AAC como chiado alto). Vale também para a live
  // só de áudio (antes ela ficava com o que a live anterior tinha deixado)
  if (st.nativo?.compartilhando) {
    const aac = [...st.pares.values()].every((p) => p.remoto.aac);
    if (aac !== st.aacLive) { st.aacLive = aac; invoke('som_aac', { ligado: aac }).catch(() => {}); registrar('info', `live: som ${aac ? 'em AAC' : 'sem compressão (alguém com versão antiga)'}`); }
  } else st.aacLive = undefined;
  if (!st.nativo?.compartilhando || !n || st.soAudio) { st.taxaLive = null; return; }
  // quem assiste de verdade: a sua prévia (TCP, do seu próprio IP) não conta
  const vis = (n.vis || []).filter((v) => v.udp || v.ip !== st.nativo.ip);
  const teto = alvo().mbps * 1000, esp = Math.max(1, vis.length);
  // piso: abaixo disso a imagem fica toda quadriculada (antes caía até 1,2 Mbps com qualquer oscilação de ping)
  const piso = Math.min(teto, Math.max(2500, Math.round(teto * 0.45)));
  let tl = st.taxaLive;
  // upload que já funcionou numa live anterior (taxa × pessoas): começa nele em vez de no teto, que levava uns 4 s descartando
  const lembrada = Number(localStorage.getItem('rvc-upload-live')) || 0;
  const cabe = (e) => (lembrada ? Math.max(piso, Math.round(lembrada / e)) : teto);
  if (!tl) tl = st.taxaLive = { kbps: Math.min(teto, cabe(esp)), base: new Map(), desc: n.descartes || 0, calmo: 0, ruim: 0, esp, enviado: false };
  // mais gente assistindo: não divide por precaução (09/12, 3 amigos sem perda: cada entrada baixava de 5 para 3,8 Mbps e
  // para 900p à toa). Se o upload não der conta, os descartes e o ping baixam em poucos segundos.
  tl.esp = esp;
  // ping de cada um comparado com o normal dele (o normal vai se acomodando devagar)
  let piora = 0, k = 0;
  for (const par of st.pares.values()) {
    const ms = par.stats?.ms;
    if (ms == null) continue;
    const b = Math.min(ms, (tl.base.get(par.id) ?? ms) + 0.5);
    tl.base.set(par.id, b);
    piora += ms - b; k++;
  }
  const atraso = k ? piora / k : 0;
  // perda o UDP recupera sozinho. Perda sem o ping subir é do Wi-Fi, não falta de banda (no teste de 18/11: 4% perdidos,
  // tudo recuperado, e a taxa caía à toa para 3 Mbps). Só abaixa com perda + atraso, ou perda muito alta.
  // cada espectador: descartou quadro, perda alta, ou perda com o ping dele subindo = está mal
  tl.descPor ||= new Map();
  const ruins = vis.filter((v) => {
    const c = v.ip + (v.udp ? ':u' : ':t'), d0 = tl.descPor.get(c) ?? v.desc;
    tl.descPor.set(c, v.desc);
    const b = Math.min(v.rtt || 0, (tl.base.get(c) ?? v.rtt ?? 0) + 0.5);
    tl.base.set(c, b);
    return v.desc > d0 || v.perda > 15 || (v.perda > 8 && (v.rtt || 0) - b > 30);
  });
  const perda = Math.max(0, ...vis.map((v) => v.perda || 0));
  // um só com internet ruim não derruba a live de todos (09/12: 83% de perda de um baixava a de todo mundo, até a prévia):
  // só abaixa se a maioria está mal (ou se é o único assistindo). O que está mal perde quadros até o próximo quadro-chave.
  const descartou = ruins.length > 0 && (ruins.length * 2 > vis.length || vis.length === 1);
  if (ruins.length && !descartou && Date.now() - (tl.avisouRuim || 0) > 30000) {
    tl.avisouRuim = Date.now();
    // (nunca o IP no registro: quem assiste direto aparece pelo endereço da internet, que vem do pedido de abrir caminho)
    const nomes = ruins.map((v) => [...st.pares.values()].find((p) => p.ip === v.ip || st.viaDireta?.get(v.ip) === p.id)?.nome || 'alguém').join(', ');
    registrar('info', `live: conexão ruim com ${nomes} (perda ${Math.round(Math.max(...ruins.map((v) => v.perda || 0)))}%); qualidade mantida para os outros`);
  }
  // só abaixa com sinal claro: quadro descartado (a rede não deu conta) ou ping alto por 3 s seguidos
  tl.ruim = atraso > 80 ? tl.ruim + 1 : 0;
  let novo = Math.min(Math.max(tl.kbps, piso), teto);
  // ping oscilando (Radmin por TCP): cada queda dobra o tempo tranquilo exigido para subir de novo (4 s até 32 s),
  // senão a taxa fica subindo e caindo e a fila do caminho enche a cada subida (ping de 80 a 800 ms)
  tl.espera ||= 4;
  if (descartou || tl.ruim >= 3) { novo = Math.max(piso, Math.round(novo * (perda > 15 ? 0.7 : 0.8))); tl.calmo = 0; tl.ruim = 0; tl.espera = Math.min(32, tl.espera * 2); }
  else if (++tl.calmo >= tl.espera) {
    tl.espera = Math.max(4, tl.espera - 4);
    // 4 s tranquilo: esse upload aguenta (com 1 pessoa só, não diz quanto cabe: só guarda se for mais)
    if (vis.length >= 2 || novo * vis.length > lembrada) localStorage.setItem('rvc-upload-live', String(novo * vis.length));
    novo = Math.min(teto, Math.round(novo * 1.15)); tl.calmo = 0;
  }
  // pouca banda para a resolução: baixa a resolução e mantém os quadros (720p com 2,5 Mbps fica bem melhor que 1080p
  // quadriculado). Baixar só com folga de 25%, subir só sem folga, e no máximo uma troca a cada 10 s (cada troca recomeça o encoder).
  // e só depois de 5 s pedindo a mesma altura (um pico de 1 s trocava duas vezes em 10 s, cada troca é uma travada)
  const alt = alturaParaTaxa(novo, tl.alt);
  if (alt !== tl.altCand) { tl.altCand = alt; tl.altDesde = Date.now(); }
  if (alt !== tl.alt && Date.now() - tl.altDesde >= 5000 && Date.now() - (tl.altEm || 0) > 10000) {
    registrar('info', `live: resolução ${alt ? alt + 'p' : 'a escolhida'} (taxa ${(novo / 1000).toFixed(1)} Mbps)`);
    tl.alt = alt; tl.altEm = Date.now(); tl.enviado = false;
  }
  if (novo !== tl.kbps || !tl.enviado) {
    if (novo !== tl.kbps) registrar('info', `live: taxa ${(novo / 1000).toFixed(1)} Mbps (${esp} assistindo, atraso ${Math.round(atraso)} ms${perda ? `, perda ${perda.toFixed(1)}%` : ''}${descartou ? ', descartando' : ''})`);
    tl.kbps = novo; tl.enviado = true;
    invoke('taxa_live', { kbps: novo, altura: tl.alt || 0 }).catch(() => {});
  }
}

/** Maior altura (da escolhida para baixo, até 720p) que a taxa aguenta, pela mesma conta do teto em alvo(). 0 = a escolhida. */
function alturaParaTaxa(kbps, atual) {
  const a = alvo();
  // mesma conta e mesmo arredondamento do teto: sem isso, em 1440p60, 4K e ultrawide a conta dava um pouco acima do
  // teto e a resolução nunca voltava a subir depois de cair
  const precisa = (h) => Math.min(10, Math.max(3, Math.round(5 * ((h * h * (a.w / a.h)) / (1920 * 1080)) ** 0.6 * (a.fps / 60) ** 0.5)));
  for (const h of [a.h, 1080, 900, 720].filter((h) => h <= a.h)) {
    const folga = atual && h > atual ? 1 : 1.25; // para subir, sem folga (evita ficar trocando)
    if (precisa(h) <= (kbps / 1000) * folga || h === 720) return h >= a.h ? 0 : h;
  }
  return 0;
}

/** Um tique por vez: as estatísticas da live às vezes levam mais de 1 s, e os tiques se empilhavam (sessão longa ficava lenta). */
let tiqueRodando = false;
async function tique() {
  if (tiqueRodando) return;
  tiqueRodando = true;
  try { await tiqueDeVerdade(); } finally { tiqueRodando = false; }
}
async function tiqueDeVerdade() {
  const agora = Date.now();
  let mudou = false;
  // Ninguém mais se ouve ao mesmo tempo: quem caiu fui eu (Radmin desligado, rede fora). A lista congela em vez de esvaziar.
  const ouvido = [...st.presenca.values()].some((p) => agora - p.visto <= EXPIRA_MS);
  const fora = !conectado() || (!ouvido && st.presenca.size >= 2);
  if (fora !== !!st.foraDesde) {
    st.foraDesde = fora ? agora : 0; mudou = true;
    document.body.classList.toggle('sem-rede', fora);
    registrar(fora ? 'aviso' : 'info', fora ? 'rede: sem sinal do grupo' : 'rede: grupo de volta'); if (fora) aviso(conectado() ? 'Sem sinal do grupo.' : semConexao(), true); else aviso('Conectado de novo.');
    if (!fora) for (const p of st.presenca.values()) p.visto = Math.max(p.visto, agora); // 10 s para cada um reaparecer
  }
  // quem some sem avisar que saiu caiu (rede, Radmin, travou): fica "sem sinal" um tempo antes de virar offline comum
  if (!fora) for (const [id, p] of st.presenca) if (agora - p.visto > EXPIRA_MS) { st.presenca.delete(id); st.caiu.set(id, agora); mudou = true; }
  for (const [id, t] of st.bloqueio) if (t < agora) st.bloqueio.delete(id);
  // prévia de live de quem saiu do ar ou ficou offline: não fica guardada à toa
  if (st.previas) for (const id of st.previas.keys()) if (!st.presenca.get(id)?.prv) st.previas.delete(id);
  reconciliar();
  await Promise.all([...st.pares.values()].map((par) => coletar(par).catch(() => {})));
  verificarCongestao();
  for (const par of st.pares.values()) { aplicarParametros(par); aplicarParamCam(par); }
  const ni = st.nativo ? await invoke('info_captura').catch(() => null) : null;
  if (ni !== 'ocupado') st.nativoInfo = ni; // abrindo/fechando a live: fica com a última
  // a captura não reabriu (trocar qualidade, tela ou codec falhou): sem isso a live ficava AO VIVO com a imagem parada
  st.semCaptura = st.nativo?.compartilhando && ni === null && !st.trocandoCodec ? (st.semCaptura || 0) + 1 : 0;
  // a captura parou sozinha (janela fechada, tela desligada...): encerra a live em vez de mostrar um quadro parado
  const erroLive = st.nativoInfo?.info?.erro || (st.semCaptura >= 2 ? 'a captura não reabriu' : '');
  if (st.nativo?.compartilhando && erroLive) {
    registrar('aviso', 'live parou: ' + erroLive);
    aviso(erroLive.includes('fechou') ? 'A janela da live fechou.' : 'A live parou.');
    st.semCaptura = 0;
    pararTela();
  }
  // a conexão de uma live que eu assisto caiu (rede, Radmin) e a live segue: abre de novo em vez de ficar com a imagem parada
  let reabrir = false;
  for (const [k, e] of st.midia) if (e._visor?.fechado && e._par && agora - (e._criado || 0) > 5000) { e.remove(); st.midia.delete(k); reabrir = true; }
  if (reabrir) atualizarMidia();
  conferirCodec();
  diagFoco();
  ajustarTaxaLive();
  planejarRepasse();
  if (st.visorPrevia) {
    const v = st.visorPrevia;
    $('previa-info').textContent = v.w ? `${v.w}×${v.h} · ${v.fps} qps` : v.erro || 'conectando…';
  }
  if (mudou || (!st.presenca.size && performance.now() < 11000)) render();
  else {
    // fora de sala e sem live: nada desses três muda sozinho, então para de refazer (uma última vez ao sair)
    const ocupado = !!(st.sala || st.midia.size || st.tela || st.nativo?.compartilhando);
    if (ocupado || st.tiqueAtivo) { renderMembros(); renderLive(); renderRotulos(); }
    st.tiqueAtivo = ocupado;
  }
}
