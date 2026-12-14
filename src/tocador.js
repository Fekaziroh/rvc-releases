'use strict';
// Tocador da sala: links do YouTube e do SoundCloud tocam para todos da chamada, juntos.
// O estado (fila, qual toca, pausado, posição) vai no canal de estado de cada par (enviarEstado); vale o mais novo.
// O vídeo é o player embutido de cada site (youtube-nocookie / w.soundcloud.com), controlado por mensagens:
// nenhum script deles roda no app. Cada um escolhe Vídeo ou Só áudio e o próprio volume.
// shortcut: a posição usa o relógio de cada PC; relógios com segundos de diferença tocam com essa diferença

const TOC_FILA_MAX = 50;
const YT = 'https://www.youtube-nocookie.com', SC = 'https://w.soundcloud.com';
const scValido = (id) => typeof id === 'string' && id.length <= 150 && /^\/[\w-]+\/[\w-]+(\/[\w-]+)?$/.test(id);

/** Link colado -> { t: 'yt' | 'sc', id } (null se não for do YouTube nem do SoundCloud). */
function linkTocavel(txt) {
  let u;
  try { u = new URL(String(txt).trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (h === 'youtu.be') id = u.pathname.slice(1, 12);
  else if (h === 'youtube.com') id = u.searchParams.get('v') || (/^\/(shorts|embed|live)\/([\w-]{11})/.exec(u.pathname) || [])[2];
  if (id && /^[\w-]{11}$/.test(id)) return { t: 'yt', id };
  const caminho = u.pathname.replace(/\/$/, '');
  if (h === 'soundcloud.com' && scValido(caminho)) return { t: 'sc', id: caminho };
  return null;
}

/** Estado vindo de outro PC: só o que tem forma certa. */
function tocadorValido(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.fila)) return null;
  const fila = o.fila.slice(0, TOC_FILA_MAX)
    .filter((x) => x && ((x.t === 'yt' && /^[\w-]{11}$/.test(x.id || '')) || (x.t === 'sc' && scValido(x.id))))
    .map((x) => ({ t: x.t, id: x.id, tit: texto(x.tit, 100).trim() || null, por: idOk(x.por) ? x.por : null }));
  const ts = Number(o.ts), pos = Number(o.pos);
  if (!tsValido(ts) || !Number.isFinite(pos) || pos < 0 || pos > 86400 || !idOk(o.por)) return null;
  return { fila, i: Math.max(0, Math.min(Number(o.i) | 0, fila.length)), tocando: o.tocando === true, pos, ts, por: o.por };
}

const toc = { holder: null, rot: null, frame: null, chave: null, pronto: false, tempo: null, tempoEm: 0, timer: 0 };
const posAgora = (s) => (s.tocando ? s.pos + (Date.now() - s.ts) / 1000 : s.pos);
const itemAtual = () => (st.sala && st.toc && st.toc.i < st.toc.fila.length ? st.toc.fila[st.toc.i] : null);
const tocVolume = () => Math.max(0, Math.min(100, eu.tocVol ?? 60));

/** Muda o estado (fila, pausa, pular...) e manda para todos da chamada. */
function mudarTocador(f) {
  const s = st.toc ? { ...st.toc, fila: st.toc.fila.map((x) => ({ ...x })), pos: posAgora(st.toc) } : { fila: [], i: 0, tocando: false, pos: 0 };
  f(s);
  s.i = Math.max(0, Math.min(s.i, s.fila.length));
  if (s.i >= s.fila.length) { s.tocando = false; s.pos = 0; }
  Object.assign(s, { ts: Date.now(), por: eu.id });
  st.toc = s;
  aplicarTocador();
  for (const par of st.pares.values()) enviarEstado(par);
}
function receberTocador(o) {
  const s = tocadorValido(o);
  if (!s || !st.sala) return;
  if (st.toc && !(s.ts > st.toc.ts || (s.ts === st.toc.ts && s.por > st.toc.por))) return;
  // título que este PC já leu do player e o outro ainda não tinha
  for (const x of s.fila) if (!x.tit) x.tit = st.toc?.fila.find((y) => y.t === x.t && y.id === x.id)?.tit || null;
  st.toc = s;
  aplicarTocador();
}
/** Saiu da chamada: o tocador some (quem ficou continua). */
function sairTocador() { st.toc = null; aplicarTocador(); }

// ------------------------------------------------------------ o player
function cmd(func, args = []) {
  const w = toc.frame?.contentWindow;
  if (!w) return;
  if (toc.frame._t === 'yt') w.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
  else w.postMessage(JSON.stringify({ method: func, value: args[0] }), SC);
}
function criarFrame(it, pos) {
  fecharFrame();
  const f = el('iframe');
  f._t = it.t;
  f.allow = 'autoplay; encrypted-media';
  f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  f.src = it.t === 'yt'
    ? `${YT}/embed/${it.id}?enablejsapi=1&autoplay=1&controls=0&disablekb=1&playsinline=1&rel=0&start=${Math.floor(pos)}&origin=${encodeURIComponent(location.origin)}`
    : `${SC}/player/?url=${encodeURIComponent('https://soundcloud.com' + it.id)}&auto_play=true&visual=true&show_comments=false`;
  f.onload = () => { if (f._t === 'yt') f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); };
  Object.assign(toc, { frame: f, pronto: false, tempo: null });
  suporte().append(f);
  clearInterval(toc.timer);
  toc.timer = setInterval(sincronizar, 2000); // só existe com algo na fila
}
function fecharFrame() {
  clearInterval(toc.timer); toc.timer = 0;
  toc.frame?.remove();
  Object.assign(toc, { frame: null, chave: null, pronto: false, tempo: null });
}
/** Acerta o player com o estado: tocando/pausado, volume e posição (se passou de 2,5 s de diferença). */
function sincronizar() {
  const s = st.toc;
  if (!toc.pronto || !s || !itemAtual()) return;
  const alvo = posAgora(s);
  if (toc.frame._t === 'yt') { cmd('setVolume', [tocVolume()]); cmd(s.tocando ? 'playVideo' : 'pauseVideo'); }
  else { cmd('setVolume', [tocVolume()]); cmd(s.tocando ? 'play' : 'pause'); }
  if (toc.tempo == null) return;
  const agora = toc.tempo + (s.tocando ? (Date.now() - toc.tempoEm) / 1000 : 0);
  if (Math.abs(agora - alvo) > 2.5) {
    if (toc.frame._t === 'yt') cmd('seekTo', [alvo, true]); else cmd('seekTo', [alvo * 1000]);
    toc.tempo = alvo; toc.tempoEm = Date.now();
  }
}
/** Mensagens do player (só do nosso iframe). */
addEventListener('message', (e) => {
  if (!toc.frame || e.source !== toc.frame.contentWindow || (e.origin !== YT && e.origin !== SC)) return;
  let d;
  try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
  if (!d || typeof d !== 'object') return;
  const it = itemAtual();
  if (e.origin === YT) {
    if (d.event === 'onReady') { toc.pronto = true; sincronizar(); }
    const i = d.event === 'infoDelivery' && d.info;
    if (!i) return;
    toc.pronto = true;
    if (Number.isFinite(i.currentTime)) { toc.tempo = i.currentTime; toc.tempoEm = Date.now(); }
    if (it && !it.tit && typeof i.videoData?.title === 'string' && i.videoData.title) { it.tit = texto(i.videoData.title, 100); renderTocador(); }
    if (i.playerState === 0) fimDoItem();
  } else {
    if (d.method === 'ready') {
      toc.pronto = true;
      for (const ev of ['playProgress', 'finish']) cmd('addEventListener', [ev]);
      cmd('getCurrentSound');
      const s = st.toc;
      if (s) cmd('seekTo', [posAgora(s) * 1000]);
      sincronizar();
    } else if (d.method === 'playProgress' && Number.isFinite(d.value?.currentPosition)) { toc.tempo = d.value.currentPosition / 1000; toc.tempoEm = Date.now(); }
    else if (d.method === 'finish') fimDoItem();
    else if (d.method === 'getCurrentSound' && it && !it.tit && typeof d.value?.title === 'string') { it.tit = texto(d.value.title, 100); renderTocador(); }
  }
});
/** Acabou: o próximo da fila (todos chegam à mesma conta; vale o mais novo). */
function fimDoItem() {
  const i = st.toc?.i;
  if (i == null || toc.chave !== chaveItem(i)) return;
  toc.chave = 'fim';
  mudarTocador((s) => { if (s.i === i) { s.i = i + 1; s.pos = 0; } });
}
const chaveItem = (i) => { const it = st.toc?.fila[i]; return it ? `${i}:${it.t}:${it.id}` : null; };

/** O player fica num suporte que muda de lugar: no palco (Vídeo, dentro de uma tela) ou escondido fora da tela
 * (Só áudio). Mudar de lugar recarrega o player, e ele volta para a posição da sala sozinho. */
function suporte() { return (toc.holder ||= el('div', 'toc-frame')); }
function aplicarTocador() {
  const it = itemAtual();
  if (!it) fecharFrame();
  else if (toc.chave !== chaveItem(st.toc.i) || !toc.frame) { criarFrame(it, posAgora(st.toc)); toc.chave = chaveItem(st.toc.i); }
  else sincronizar();
  if (toc.rot && it) toc.rot.textContent = it.tit || (it.t === 'yt' ? 'YouTube' : 'SoundCloud');
  atualizarMidia(); // coloca ou tira a tela do palco
  // Só áudio (ou a tela saiu do palco): o suporte vai para fora da tela, tocando
  if (it && !suporte().isConnected) ($('toc-oculto') || document.body.appendChild(Object.assign(el('div'), { id: 'toc-oculto' }))).append(suporte());
  if (!it) toc.holder?.remove();
  renderTocador();
}
/** Para o palco (quererMidia): o player, se estiver no modo Vídeo. */
const tocadorNoPalco = () => !!(itemAtual() && eu.tocVideo !== false);
function criarTileTocador() {
  const box = el('div', 'tela tocador');
  const it = itemAtual();
  toc.rot = el('div', 'tela-rotulo', it?.tit || (it?.t === 'sc' ? 'SoundCloud' : 'YouTube'));
  box.append(suporte(), toc.rot);
  box._rotulo = toc.rot;
  $('telas').append(box);
  return box;
}

// ------------------------------------------------------------ painel (botão de play no chat da sala)
function abrirTocador(botao) {
  abrirPainelExtra(botao, 'painel-toc', (p) => { p._tocador = true; desenharPainelTocador(p); });
}
function renderTocador() {
  // o botão só aparece no chat da chamada em que estou (canal, ou a conversa na chamada privada)
  for (const x of document.querySelectorAll('.btn-tocador')) { x.classList.toggle('oculto', !st.sala || x._conv?.() !== convDaSala()); x.classList.toggle('ligado', !!itemAtual()); }
  if (painelExtra?._tocador) desenharPainelTocador(painelExtra);
}
function desenharPainelTocador(p) {
  const foco = document.activeElement?.classList.contains('toc-link') ? document.activeElement.value : null;
  p.replaceChildren();
  const topo = el('div', 'extra-topo'); topo.append(el('span', 'rotulo-secao', 'Tocar na sala'));
  const add = el('form', 'toc-add');
  const link = el('input', 'toc-link'); link.placeholder = 'Link do YouTube ou SoundCloud'; link.setAttribute('aria-label', link.placeholder); link.maxLength = 300;
  const ok = el('button', 'btn pequeno primario', 'Adicionar'); ok.type = 'submit';
  add.append(link, ok);
  add.onsubmit = (e) => {
    e.preventDefault();
    const it = linkTocavel(link.value);
    if (!it) { aviso('Link do YouTube ou SoundCloud.', true); return; }
    if ((st.toc?.fila.length || 0) - (st.toc?.i || 0) >= TOC_FILA_MAX) { aviso('Fila cheia.', true); return; }
    link.value = '';
    mudarTocador((s) => {
      // o que já tocou sai da lista (a fila não cresce sem fim)
      if (s.i > 0) { s.fila = s.fila.slice(s.i); s.i = 0; }
      const vazia = s.i >= s.fila.length;
      s.fila.push({ ...it, tit: null, por: eu.id });
      if (vazia) { s.tocando = true; s.pos = 0; }
    });
  };
  p.append(topo, add);
  const s = st.toc, it = itemAtual();
  if (it) {
    const agora = el('div', 'toc-agora');
    const info = el('div', 'toc-info');
    info.append(el('small', '', it.t === 'yt' ? 'YouTube' : 'SoundCloud'), el('b', '', it.tit || 'Carregando…'));
    const quem = it.por && (it.por === eu.id ? eu.nome : st.presenca.get(it.por)?.nome);
    if (quem) info.append(el('small', '', 'Pedido por ' + quem));
    const bt = el('div', 'toc-botoes');
    const tp = botaoIcone(s.tocando ? 'pausar' : 'tocar', s.tocando ? 'Pausar' : 'Tocar');
    tp.onclick = () => mudarTocador((x) => { x.tocando = !x.tocando; });
    const pula = botaoIcone('pular', 'Pular');
    pula.onclick = () => mudarTocador((x) => { x.i++; x.pos = 0; x.tocando = true; });
    const para = botaoIcone('pararToc', 'Parar');
    para.onclick = () => mudarTocador((x) => { x.fila = []; x.i = 0; });
    bt.append(tp, pula, para);
    // ondas: o som do YouTube/SoundCloud fica no player deles (o app não lê), então elas seguem o tocar/pausar
    const ondas = el('span', 'toc-ondas' + (s.tocando ? ' tocando' : '')); for (let i = 0; i < 7; i++) ondas.append(el('i'));
    agora.append(ondas, info, bt);
    // do próprio PC: Vídeo / Só áudio e volume
    const meu = el('div', 'toc-meu');
    const seg = el('div', 'segmentos pequeno');
    for (const [v, nome] of [[true, 'Vídeo'], [false, 'Só áudio']]) {
      const b = el('button', 'segmento' + ((eu.tocVideo !== false) === v ? ' sel' : ''), nome); b.type = 'button';
      b.onclick = () => { if ((eu.tocVideo !== false) === v) return; eu.tocVideo = v; salvarEmBreve(); aplicarTocador(); };
      seg.append(b);
    }
    const vol = el('input'); vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = tocVolume(); vol.setAttribute('aria-label', 'Volume');
    vol.oninput = () => { eu.tocVol = +vol.value; cmd('setVolume', [eu.tocVol]); };
    vol.onchange = () => salvarEmBreve();
    const vi = el('span', 'toc-vol-ic'); vi.append(icone('volume'));
    meu.append(seg, vi, vol);
    p.append(agora, meu);
    const prox = s.fila.slice(s.i + 1);
    if (prox.length) {
      const l = el('div', 'toc-fila');
      l.append(el('span', 'rotulo-secao', `A seguir · ${prox.length}`));
      prox.forEach((x, k) => {
        const j = s.i + 1 + k;
        const linha = el('div', 'toc-item');
        linha.append(el('span', 'toc-item-nome', x.tit || (x.t === 'yt' ? 'YouTube · ' + x.id : 'SoundCloud · ' + x.id.slice(1))));
        const tira = botaoIcone('fechar', 'Tirar da fila');
        tira.onclick = () => mudarTocador((y) => { if (y.fila[j]?.id === x.id) y.fila.splice(j, 1); });
        linha.append(tira);
        l.append(linha);
      });
      p.append(l);
    }
  } else p.append(el('div', 'extra-vazio', 'Nada tocando.'));
  if (foco != null) { link.value = foco; link.focus(); }
}

Object.assign(ICONES, {
  pular: '<path class="d" d="M5 5.2v13.6a.8.8 0 0 0 1.2.7l9.3-6.8a.8.8 0 0 0 0-1.4L6.2 4.5A.8.8 0 0 0 5 5.2Z"/><path d="M5 5.2v13.6a.8.8 0 0 0 1.2.7l9.3-6.8a.8.8 0 0 0 0-1.4L6.2 4.5A.8.8 0 0 0 5 5.2Z"/><path d="M19 5v14"/>',
  pararToc: '<rect class="d" x="5.5" y="5.5" width="13" height="13" rx="2.5"/><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/>',
});
