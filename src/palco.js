'use strict';
// Sala modular: câmera, foco numa tela, ocultar e voltar a ver, janela flutuante, destacar a live,
// arrastar para reordenar e divisórias para mudar o tamanho da conversa e das telas.

Object.assign(ICONES, {
  camera: '<rect class="d" x="2.5" y="6" width="13" height="12" rx="2.5"/><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path class="d" d="m15.5 10.5 5.2-3.2a.6.6 0 0 1 .9.5v8.4a.6.6 0 0 1-.9.5l-5.2-3.2Z"/><path d="m15.5 10.5 5.2-3.2a.6.6 0 0 1 .9.5v8.4a.6.6 0 0 1-.9.5l-5.2-3.2Z"/>',
  cameraOff: '<rect class="d" x="2.5" y="6" width="13" height="12" rx="2.5"/><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path class="d" d="m15.5 10.5 5.2-3.2a.6.6 0 0 1 .9.5v8.4a.6.6 0 0 1-.9.5l-5.2-3.2Z"/><path d="m15.5 10.5 5.2-3.2a.6.6 0 0 1 .9.5v8.4a.6.6 0 0 1-.9.5l-5.2-3.2Z"/><path d="m2.5 2.5 19 19"/>',
  foco: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  grade: '<rect class="d" x="3" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="3" y="3" width="7.5" height="7.5" rx="1.8"/><rect class="d" x="13.5" y="3" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8"/><rect class="d" x="3" y="13.5" width="7.5" height="7.5" rx="1.8"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8"/><rect class="d" x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8"/>',
  destaque: '<rect class="d" x="3" y="3" width="18" height="12" rx="2"/><rect x="3" y="3" width="18" height="12" rx="2"/><rect x="3" y="18" width="5" height="3" rx="1"/><rect x="9.5" y="18" width="5" height="3" rx="1"/><rect x="16" y="18" width="5" height="3" rx="1"/>',
  ladoALado: '<rect class="d" x="2" y="6" width="9" height="12" rx="2"/><rect x="2" y="6" width="9" height="12" rx="2"/><rect class="d" x="13" y="6" width="9" height="12" rx="2"/><rect x="13" y="6" width="9" height="12" rx="2"/>',
  desfocar: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
  flutuante: '<path d="M21 9V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><rect class="d" x="12" y="13" width="10" height="7" rx="1.8"/><rect x="12" y="13" width="10" height="7" rx="1.8"/>',
  destacar: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  olho: '<path class="d" d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  olhoOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13.2 13.2 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
  telaCheia: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  volume: '<path class="d" d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
});

st.camMsid = new MediaStream();
st.dispensadas = new Set(); // cartões de live fechados no X (voltam pelo AO VIVO ou pela faixa de escondidas)
st.assistindoIds = new Set(); // de quem você assistia (por pessoa: vale quando a live dela fecha e abre de novo)
st.assistindo = new Set();   // lives que você clicou para assistir (as outras ficam num cartão até o clique)
st.ocultas = new Set();      // "n:<pessoa>", "t:<pessoa>", "c:<pessoa>": telas que você escondeu
st.destacadas = new Map();   // mesma chave -> rótulo da janela separada
st.foco = null;

/** "n:id:g:porta" -> "n:id": a mesma tela da mesma pessoa, mesmo se ela reconectar. */
const baseTela = (k) => k.split(':').slice(0, 2).join(':');

// ------------------------------------------------------------ câmera
async function abrirCameraBruta() {
  const v = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
  if (eu.camera) {
    try { return await navigator.mediaDevices.getUserMedia({ video: { ...v, deviceId: { exact: eu.camera } }, audio: false }); }
    catch (e) { if (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError') throw e; }
  }
  return navigator.mediaDevices.getUserMedia({ video: v, audio: false });
}

async function alternarCamera() {
  if (st.cam) return desligarCamera();
  if (!st.sala || st.abrindoCam) return; // dois cliques rápidos não abrem duas câmeras
  const sala = st.sala;
  st.abrindoCam = true;
  let cam;
  try { cam = await abrirCameraBruta(); }
  catch (e) {
    UI.dicaRapida($('btn-camera'), e.name === 'NotAllowedError' ? 'Câmera bloqueada pelo Windows (Configurações › Privacidade › Câmera)' : 'Nenhuma câmera encontrada', 3200);
    return;
  } finally { st.abrindoCam = false; }
  // saiu da sala (ou trocou) enquanto a câmera abria: não leva a câmera para a próxima
  if (st.sala !== sala || st.cam) { pararStream(cam); return; }
  st.cam = cam;
  const t = st.cam.getVideoTracks()[0];
  t.contentHint = 'motion';
  t.onended = () => desligarCamera();
  registrar('info', 'câmera ligada');
  for (const par of st.pares.values()) adicionarCam(par);
  depoisDaCamera();
}
function desligarCamera() {
  if (!st.cam) return;
  pararStream(st.cam);
  st.cam = null;
  for (const par of st.pares.values()) {
    // para o transceptor também: sem isso, cada liga/desliga deixava uma seção de vídeo morta na negociação
    if (par.sCam) { const s = par.sCam; try { par.pc.removeTrack(s); par.pc.getTransceivers().find((x) => x.sender === s)?.stop(); } catch {} par.sCam = null; }
  }
  registrar('info', 'câmera desligada');
  depoisDaCamera();
}
function depoisDaCamera() {
  for (const par of st.pares.values()) enviarEstado(par);
  anunciar();
  atualizarMidia();
  render();
}
function adicionarCam(par) {
  const t = st.cam?.getVideoTracks()[0];
  if (!t) return;
  if (par.sCam) { par.sCam.replaceTrack(t).catch(() => {}); return; }
  par.sCam = par.pc.addTrack(t, st.camMsid);
}
/** Câmera: até 1,5 Mbps e 30 qps. Chamado no tique (depois que a conexão negociou). */
async function aplicarParamCam(par) {
  const s = par.sCam;
  if (!s || par.aplicandoCam) return;
  const prm = s.getParameters();
  const enc = prm.encodings?.[0];
  if (!enc || (enc.maxBitrate === 1500000 && enc.maxFramerate === 30)) return;
  enc.maxBitrate = 1500000; enc.maxFramerate = 30;
  par.aplicandoCam = true;
  try { await s.setParameters(prm); } catch (e) { console.warn('câmera setParameters', e); } finally { par.aplicandoCam = false; }
}

function criarTileCam({ s, par }) {
  const box = el('div', 'tela cam' + (par ? '' : ' minha'));
  const v = el('video');
  v.autoplay = true; v.playsInline = true; v.muted = true; v.srcObject = s;
  box.append(v);
  const rot = el('div', 'tela-rotulo');
  rot.append(el('b', '', par ? par.nome : 'Você'), icone('camera'));
  box.append(rot);
  box._par = par; box._video = v; box._fixo = true; // rótulo fixo (sem números de transmissão)
  const ctrl = el('div', 'tela-ctrl');
  box.append(ctrl);
  $('telas').append(box);
  v.play().catch(() => {});
  return box;
}

function renderBotaoCamera() {
  const b = $('btn-camera');
  const chave = String(!!st.cam);
  if (b._chave === chave) return;
  b._chave = chave;
  b.replaceChildren(icone(st.cam ? 'camera' : 'cameraOff'));
  b.title = st.cam ? 'Desligar a câmera' : 'Ligar a câmera';
  b.setAttribute('aria-label', b.title);
  b.classList.toggle('ligada', !!st.cam);
}

// ------------------------------------------------------------ botões de cada tela
function botaoTela(nome, titulo, acao) {
  const b = el('button', 'icone-b bt-' + nome); b.type = 'button';
  b.append(icone(nome)); b.title = titulo; b.setAttribute('aria-label', titulo);
  b.onclick = (e) => { e.stopPropagation(); acao(); };
  return b;
}

/** A tela da live fica com o formato do vídeo (style.css: .tela.com-ar), sem faixas pretas fora da tela cheia. */
function proporcaoTela(box, w, h) {
  if (!w || !h) return;
  box.style.setProperty('--ar', (w / h).toFixed(4));
  box.classList.add('com-ar');
}

/** Copia o quadro atual da live (não da câmera) como imagem. */
async function copiarQuadroTela(box) {
  try {
    const src = box._visor?.canvas || box._video;
    const w = src.videoWidth || src.width, h = src.videoHeight || src.height;
    if (!w || !h) throw new Error('sem quadro');
    const c = new OffscreenCanvas(w, h); c.getContext('2d').drawImage(src, 0, 0, w, h);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': await c.convertToBlob({ type: 'image/png' }) })]);
    aviso('Imagem copiada.', 'ok');
  } catch (e) { aviso('Não foi possível copiar.', true); registrar('aviso', 'copiar quadro: ' + e); }
}
function menuTela(pos, box) {
  UI.abrirMenu(pos, [
    { texto: 'Copiar imagem', icone: icone('copiar'), acao: () => copiarQuadroTela(box) },
    { texto: 'Tela cheia', icone: icone('telaCheia'), acao: () => alternarTelaCheia(box) },
  ]);
}

/** Põe os botões de foco, flutuante, destacar, ocultar e tela cheia numa tela recém-criada. */
// tela pequena (a faixa de baixo com outra live grande, por exemplo): os controles encolhem para não ficar um por cima do outro
const medeTelas = new ResizeObserver((l) => { for (const e of l) { const w = e.contentRect.width; e.target.classList.toggle('pequena', w > 0 && w < 340); e.target.classList.toggle('mini', w > 0 && w < 230); } });
function enfeitarTela(box, k) {
  box._chave = k;
  medeTelas.observe(box);
  const base = baseTela(k);
  const ctrl = box.querySelector('.tela-ctrl') || box.appendChild(el('div', 'tela-ctrl'));
  // o botão de tela cheia antigo sai: entra o conjunto novo
  ctrl.querySelector('.icone')?.remove();
  const nativo = !!box._visor;
  const remoto = !!box._par;
  // foco: só com duas telas ou mais (aplicarFoco esconde); classe própria, para não trocar o ícone do Prender o mouse
  const bf = botaoTela(st.foco === base ? 'desfocar' : 'foco', st.foco === base ? 'Voltar ao normal' : 'Destacar aqui', () => focar(base));
  bf.classList.add('btn-foco');
  ctrl.append(bf);
  if (nativo) {
    ctrl.append(botaoTela('flutuante', 'Janela flutuante', () => destacar(box, true)));
    ctrl.append(botaoTela('destacar', 'Abrir em outra janela', () => destacar(box, false)));
  } else if (box._video && document.pictureInPictureEnabled) {
    ctrl.append(botaoTela('flutuante', 'Janela flutuante', () => box._video.requestPictureInPicture().catch(() => aviso('Não foi possível abrir a janela flutuante.', true))));
  }
  // sair da live de outra pessoa: botão com texto, à vista (o olhinho sozinho passava despercebido)
  if (remoto && !box.classList.contains('cam') && !box.classList.contains('tela-convite') && !box.querySelector('.btn-jogar')) box.append(botaoJogar(box)); // ícone no canto da live (fora da barra de botões)
  // lápis: em toda live (a sua prévia também), nunca na câmera
  if (/^[nt]:/.test(k) && !box.classList.contains('cam') && !box.classList.contains('tela-aviso') && !box.querySelector('.btn-desenhar')) box.append(botaoDesenhar(box));
  if (remoto && !box.classList.contains('tela-convite') && !box.querySelector('.sair-live')) { // (o cartão tem o X)
    const s = el('button', 'sair-live'); s.type = 'button';
    s.append(icone('sair'), el('span', '', 'Sair da live'));
    s.onclick = (e) => { e.stopPropagation(); ocultar(box._base || base); };
    box.append(s);
  }
  ctrl.append(botaoTela('telaCheia', 'Tela cheia', () => alternarTelaCheia(box)));
  box.ondblclick = () => alternarTelaCheia(box);
  // clicar numa miniatura (no modo destaque) troca o destaque
  box.addEventListener('click', (e) => { if (e.target.closest('button, input') || !box.isConnected) return; if (st.foco && st.foco !== base) focar(base); }); // (Assistir e os botões da tela não trocam o destaque)
  // arrastar pelo rótulo para mudar a ordem
  box.draggable = true;
  box.addEventListener('dragstart', (e) => { if (e.target.closest('input, button')) { e.preventDefault(); return; } st.arrastando = box; box.classList.add('arrastando'); e.dataTransfer.effectAllowed = 'move'; });
  box.addEventListener('dragend', () => { box.classList.remove('arrastando'); st.arrastando = null; });
  box.addEventListener('dragover', (e) => { if (st.arrastando && st.arrastando !== box) { e.preventDefault(); } });
  box.addEventListener('drop', (e) => {
    const a = st.arrastando;
    if (!a || a === box) return;
    e.preventDefault();
    const r = box.getBoundingClientRect();
    const depois = e.clientX > r.left + r.width / 2;
    const pai = box.parentElement, antes = new Map([...pai.children].map((x) => [x, x.getBoundingClientRect()]));
    pai.insertBefore(a, depois ? box.nextSibling : box);
    // cada tela desliza do lugar antigo para o novo
    for (const [x, r0] of antes) { const r1 = x.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top; if (dx || dy) UI.animar(x, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 280, easing: UI.SUAVE }); }
  });
  aplicarFoco();
}

function focar(base) {
  st.foco = st.foco === base ? null : base;
  if (st.foco) eu.layoutSala.modo = 'destaque'; else if (eu.layoutSala.modo === 'destaque') eu.layoutSala.modo = 'grade';
  salvarEmBreve();
  // recria os botões de foco com o ícone certo
  for (const box of st.midia.values()) {
    if (!box._chave) continue;
    const b = box.querySelector('.btn-foco');
    if (b) { const f = baseTela(box._chave) === st.foco; b.replaceChildren(icone(f ? 'desfocar' : 'foco')); b.title = f ? 'Voltar ao normal' : 'Destacar aqui'; }
  }
  aplicarFoco();
}
function aplicarFoco() {
  const telas = $('telas');
  let achou = false;
  for (const box of telas.children) {
    const f = !!st.foco && box._chave && baseTela(box._chave) === st.foco;
    box.classList.toggle('focada', f);
    achou ||= f;
  }
  // modo Destaque sem tela escolhida: a primeira
  if (eu.layoutSala.modo === 'destaque' && (!st.foco || !achou) && telas.children.length > 1) {
    const b = [...telas.children].find((x) => x._chave);
    if (b) { st.foco = baseTela(b._chave); b.classList.add('focada'); achou = true; }
  }
  if (st.foco && !achou) st.foco = null;
  const varias = telas.children.length > 1;
  for (const b of telas.querySelectorAll('.btn-foco')) b.classList.toggle('oculto', !varias);
  telas.classList.toggle('modo-foco', !!st.foco && varias);
  telas.classList.toggle('modo-lado', !st.foco && varias && eu.layoutSala.modo === 'lado');
  renderModoPalco(varias);
}
/** Grade / Destaque / Lado a lado: aparece com duas telas ou mais, no canto das telas. */
const MODOS_PALCO = [['grade', 'Grade', 'grade'], ['destaque', 'Destaque', 'destaque'], ['lado', 'Lado a lado', 'ladoALado']];
function renderModoPalco(varias) {
  let box = $('modo-palco');
  if (!box) {
    box = el('div', 'modo-palco'); box.id = 'modo-palco'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Organizar');
    for (const [m, nome, ic] of MODOS_PALCO) {
      const b = el('button', 'modo-palco-b'); b.type = 'button'; b.dataset.modo = m; b.dataset.dica = nome; b.setAttribute('aria-label', nome); b.setAttribute('role', 'radio');
      b.append(icone(ic));
      b.onclick = () => escolherModoPalco(m);
      box.append(b);
    }
    $('telas').before(box);
  }
  box.classList.toggle('oculto', !varias);
  const atual = st.foco ? 'destaque' : eu.layoutSala.modo === 'lado' ? 'lado' : 'grade';
  for (const b of box.children) { const s = b.dataset.modo === atual; b.classList.toggle('sel', s); b.setAttribute('aria-checked', String(s)); }
}
function escolherModoPalco(m) {
  const telas = $('telas'), antes = new Map([...telas.children].map((x) => [x, x.getBoundingClientRect()]));
  eu.layoutSala.modo = m;
  if (m !== 'destaque') st.foco = null;
  salvarEmBreve();
  for (const box of st.midia.values()) {
    const b = box._chave && box.querySelector('.btn-foco');
    if (b) { const f = baseTela(box._chave) === st.foco; b.replaceChildren(icone(f ? 'desfocar' : 'foco')); b.title = f ? 'Voltar ao normal' : 'Destacar aqui'; }
  }
  aplicarFoco();
  // as telas vão do lugar antigo para o novo
  for (const [x, r0] of antes) { const r1 = x.getBoundingClientRect(); if (!r1.width) continue; UI.animar(x, [{ transform: `translate(${r0.left - r1.left}px, ${r0.top - r1.top}px) scale(${r0.width / r1.width}, ${r0.height / r1.height})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 320, easing: UI.SUAVE }); }
}

// ------------------------------------------------------------ ocultar e destacar
function ocultar(base) {
  st.ocultas.add(base);
  if (st.foco === base) st.foco = null;
  atualizarMidia();
  renderOcultas();
}
function mostrar(base) {
  st.ocultas.delete(base); st.dispensadas.delete(base);
  atualizarMidia();
  renderOcultas();
}

async function destacar(box, flutuante) {
  const v = box._visor, par = box._par;
  const o = par && origemDaLive(par);
  if (par && !o) return;
  const ip6 = !!o?.ipv6, ip = par ? o.ip : st.nativo?.ip, diretos = (o?.diretos || []).map((d) => (d.ip.includes(':') ? `[${d.ip}]:${d.porta}` : `${d.ip}:${d.porta}`)), porta = par ? o.porta : st.nativo?.porta, chave = par ? o.chave : st.nativo?.chave;
  if (!ip || !porta || !chave || box._abrindo) return; // dois cliques (Flutuante e Destacar) abriam duas janelas
  const base = baseTela(box._chave), sala = st.sala;
  box._abrindo = true;
  try {
    const rotulo = await invoke('abrir_visor', { ip, porta, chave, nome: par ? par.nome : 'Sua live', flutuante, saida: eu.saida || '', surdo: !!st.surdo, udp: ip6 || (!!par?.remoto?.udp && eu.liveUdp !== false), diretos });
    // saiu da sala ou a live acabou enquanto a janela abria: fecha (antes ela ficava mostrando a live fora da sala)
    if (st.sala !== sala || !st.midia.has(box._chave)) { try { (await T.window.Window.getByLabel(rotulo))?.close(); } catch {} return; }
    st.destacadas.set(base, rotulo);
    if (st.foco === base) st.foco = null;
    atualizarMidia();
    renderOcultas();
  } catch (e) { aviso('Não foi possível abrir a janela.', true); registrar('erro', 'abrir visor: ' + e); } finally { box._abrindo = false; }
}
async function trazerDeVolta(base) {
  const rotulo = st.destacadas.get(base);
  st.destacadas.delete(base);
  try { (await T.window.Window.getByLabel(rotulo))?.close(); } catch {}
  atualizarMidia();
  renderOcultas();
}
listen('visor-fechou', (e) => {
  for (const [base, r] of st.destacadas) if (r === e.payload) st.destacadas.delete(base);
  atualizarMidia();
  renderOcultas();
});

/** Faixa com o que está escondido ou em outra janela, para trazer de volta. */
function renderOcultas() {
  const box = $('telas-ocultas');
  const nomeDe = (base) => {
    const [tipo, id] = base.split(':');
    const nome = id === 'eu' ? 'Você' : st.pares.get(id)?.nome || st.presenca.get(id)?.nome || '?';
    return tipo === 'c' ? `Câmera de ${nome}` : id === 'eu' ? 'Sua live' : `Live de ${nome}`;
  };
  // só o que ainda existe (a pessoa pode ter parado a live)
  const existe = (base) => [...quererMidia().keys()].some((k) => baseTela(k) === base);
  const itens = [];
  // live escondida com o cartão na tela (prévia e Assistir): a pílula repetiria o cartão; só aparece com o cartão fechado no X
  const temCartao = (base) => /^[nt]:/.test(base) && !st.dispensadas.has(base) && base.split(':')[1] !== 'eu';
  for (const base of st.ocultas) if (existe(base) && !temCartao(base)) {
    const c = el('button', 'chip-oculta'); c.type = 'button';
    c.append(icone('olho'), el('span', '', nomeDe(base)));
    c.title = 'Voltar a ver'; c.onclick = () => mostrar(base);
    itens.push(c);
  }
  for (const [base] of st.destacadas) {
    const c = el('button', 'chip-oculta'); c.type = 'button';
    c.append(icone('destacar'), el('span', '', `${nomeDe(base)} em outra janela`));
    c.title = 'Trazer de volta'; c.onclick = () => trazerDeVolta(base);
    itens.push(c);
  }
  box.replaceChildren(...itens);
  box.classList.toggle('oculto', !itens.length);
}

// ------------------------------------------------------------ divisórias (tamanho da conversa e das telas)
function ligarDivisorias() {
  const corpo = $('sala-corpo');
  const aplicar = () => {
    corpo.style.setProperty('--larg-conversa', `${eu.layoutSala.conversa}px`);
    corpo.style.setProperty('--alt-conversa', `${eu.layoutSala.altConversa}px`);
    $('sala').style.setProperty('--alt-telas', `${eu.layoutSala.telas}%`);
  };
  aplicar();
  arrastavel($('divisor-conversa'), (dx, dy) => {
    if (corpo.classList.contains('chat-baixo')) { // chat embaixo: o divisor sobe e desce
      const maxA = Math.max(160, corpo.clientHeight - 160);
      eu.layoutSala.altConversa = Math.round(Math.min(maxA, Math.max(140, eu.layoutSala.altConversa - dy)));
      aplicar();
      return;
    }
    const max = Math.max(260, corpo.clientWidth - 320);
    eu.layoutSala.conversa = Math.round(Math.min(max, Math.max(240, eu.layoutSala.conversa - dx)));
    aplicar();
  });
  arrastavel($('divisor-telas'), (_, dy) => {
    const h = $('telas').parentElement.clientHeight || 1;
    eu.layoutSala.telas = Math.round(Math.min(92, Math.max(25, eu.layoutSala.telas + (dy / h) * 100)));
    aplicar();
  });
  $('divisor-conversa').ondblclick = () => { eu.layoutSala.conversa = 300; eu.layoutSala.altConversa = 240; aplicar(); salvarEmBreve(); };
  $('divisor-telas').ondblclick = () => { eu.layoutSala.telas = 68; aplicar(); salvarEmBreve(); };
}
function arrastavel(alca, mover) {
  alca.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    alca.setPointerCapture(e.pointerId);
    alca.classList.add('ativo');
    let x = e.clientX, y = e.clientY;
    const mv = (ev) => { mover(ev.clientX - x, ev.clientY - y); x = ev.clientX; y = ev.clientY; };
    // os dois fins saem juntos (com "once", o que não disparou ficava preso e somava a cada arraste)
    // Alt+Tab no meio solta a captura sem pointerup: lostpointercapture também encerra (a divisória ficava presa ao mouse)
    const fim = () => { alca.removeEventListener('pointermove', mv); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) alca.removeEventListener(t, fim); alca.classList.remove('ativo'); salvarEmBreve(); };
    alca.addEventListener('pointermove', mv);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) alca.addEventListener(t, fim);
  });
}
function layoutSalaValido(l) {
  const o = l && typeof l === 'object' ? l : {};
  const conversa = Number(o.conversa), telas = Number(o.telas);
  const alt = Number(o.altConversa);
  return { conversa: Number.isFinite(conversa) ? Math.min(900, Math.max(240, conversa)) : 300, telas: Number.isFinite(telas) ? Math.min(92, Math.max(25, telas)) : 68, pessoas: o.pessoas !== false,
    modo: ['grade', 'destaque', 'lado'].includes(o.modo) ? o.modo : 'grade',
    chat: o.chat === 'baixo' ? 'baixo' : 'lado', altConversa: Number.isFinite(alt) ? Math.min(900, Math.max(140, alt)) : 240,
    pilulas: o.pilulas && Number.isFinite(+o.pilulas.x) && Number.isFinite(+o.pilulas.y) ? { x: +o.pilulas.x, y: +o.pilulas.y } : undefined };
}

function ligarPalco() {
  $('btn-camera').onclick = alternarCamera;
  renderBotaoCamera();
  ligarDivisorias();
}
