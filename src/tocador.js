'use strict';
// Tocador da sala: links do YouTube, SoundCloud, Twitch e Kick tocam para todos da chamada, juntos.
// O estado (fila, qual toca, pausado, posição) vai no canal de estado de cada par (enviarEstado); vale o mais novo.
// O vídeo é o player embutido de cada site (youtube-nocookie / w.soundcloud.com / player.twitch.tv / player.kick.com),
// controlado por mensagens: nenhum script deles roda no app. Cada um escolhe Vídeo ou Só áudio e o próprio volume.
// Ao vivo (Twitch, Kick, live do YouTube): sem posição para acertar; pausar fecha o player e voltar abre na ponta, ao vivo.
// No YouTube a barra do próprio player fica (qualidade, avançar): pausar ou pular ali vale para a sala toda.
// shortcut: a posição usa o relógio de cada PC; relógios com segundos de diferença tocam com essa diferença

const TOC_FILA_MAX = 50;
const YT = 'https://www.youtube-nocookie.com', SC = 'https://w.soundcloud.com', TW = 'https://player.twitch.tv', KK = 'https://player.kick.com';
const scValido = (id) => typeof id === 'string' && id.length <= 150 && /^\/[\w-]+\/[\w-]+(\/[\w-]+)?$/.test(id);
const NAO_CANAL = ['videos', 'directory', 'settings', 'search', 'downloads', 'jobs', 'p', 'subscriptions', 'inventory', 'wallet', 'drops', 'categories', 'browse', 'following', 'login', 'signup'];
const canalValido = (t, id) => typeof id === 'string' && (t === 'tw' ? /^[a-z0-9_]{3,25}$/ : /^[a-z0-9_-]{3,25}$/).test(id) && !NAO_CANAL.includes(id);
const SITES = { yt: 'YouTube', sc: 'SoundCloud', tw: 'Twitch', kk: 'Kick' };
const itemValido = (x) => x && ((x.t === 'yt' && /^[\w-]{11}$/.test(x.id || '')) || (x.t === 'sc' && scValido(x.id)) || ((x.t === 'tw' || x.t === 'kk') && canalValido(x.t, x.id)));
/** Ao vivo: sem posição (Twitch e Kick sempre; YouTube quando o player diz que é live). */
const aoVivo = (it) => !!it && (it.t === 'tw' || it.t === 'kk' || it.ao === true);

/** "90", "90s", "1m30s", "1h2m3s" -> segundos (0 se não der). */
function segundosLink(v) {
  if (!v) return 0;
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(String(v).trim());
  const s = m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  return s > 0 && s < 86400 ? s : 0;
}
/** Onde o item começa: o tempo do link (youtu.be/...?t=90), ou do começo. */
const inicioDe = (it) => (it && !aoVivo(it) && Number.isFinite(it.ini) ? it.ini : 0);

/** Link colado -> { t: 'yt' | 'sc' | 'tw' | 'kk', id } (null se não for de nenhum desses). */
function linkTocavel(txt) {
  let u;
  try { u = new URL(String(txt).trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (h === 'youtu.be') id = u.pathname.slice(1, 12);
  else if (h === 'youtube.com') id = u.searchParams.get('v') || (/^\/(shorts|embed|live)\/([\w-]{11})/.exec(u.pathname) || [])[2];
  if (id && /^[\w-]{11}$/.test(id)) {
    const ini = segundosLink(u.searchParams.get('t') || u.searchParams.get('start'));
    return { t: 'yt', id, ...(/^\/live\//.test(u.pathname) && { ao: true }), ...(ini > 0 && { ini }) };
  }
  const caminho = u.pathname.replace(/\/$/, '');
  if (h === 'soundcloud.com' && scValido(caminho)) return { t: 'sc', id: caminho };
  // Twitch e Kick: só o canal (ao vivo); vídeo gravado não tem como tocar junto
  const canal = /^\/([\w-]+)$/.exec(caminho)?.[1]?.toLowerCase();
  if (h === 'twitch.tv' && canalValido('tw', canal)) return { t: 'tw', id: canal };
  if (h === 'kick.com' && canalValido('kk', canal)) return { t: 'kk', id: canal };
  return null;
}

/** Estado vindo de outro PC: só o que tem forma certa. */
function tocadorValido(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.fila)) return null;
  const bruta = o.fila.slice(0, TOC_FILA_MAX);
  const fila = bruta
    .filter(itemValido)
    .map((x) => ({ t: x.t, id: x.id, tit: texto(x.tit, 100).trim() || null, por: idOk(x.por) ? x.por : null, ...(x.ao === true && { ao: true }),
      ...(x.t === 'yt' && Number.isInteger(x.ini) && x.ini > 0 && x.ini < 86400 && { ini: x.ini }) }));
  const ts = Number(o.ts), pos = Math.min(86400, Math.max(0, Number(o.pos))); // negativo (relógio adiantado) vira 0, sem jogar a mudança fora
  if (!tsValido(ts) || !Number.isFinite(pos) || !idOk(o.por)) return null;
  // item que esta versão não conhece sai da fila: a posição conta só os que ficaram (senão tocava outra música)
  const i = bruta.slice(0, Math.max(0, Number(o.i) | 0)).filter(itemValido).length;
  return { fila, i: Math.min(i, fila.length), tocando: o.tocando === true, pos, ts, por: o.por };
}

const toc = { holder: null, rot: null, cartao: null, fora: false, frame: null, chave: null, pronto: false, tempo: null, tempoEm: 0, timer: 0, dur: 0, estado: -1, cmdEm: 0, seekEm: 0, vol: -1 };
const posAgora = (s) => Math.max(0, s.tocando ? s.pos + (Date.now() - s.ts) / 1000 : s.pos); // (relógio de outro PC adiantado dava negativo)
const itemAtual = () => (st.sala && st.toc && st.toc.i < st.toc.fila.length ? st.toc.fila[st.toc.i] : null);
const tocVolume = () => Math.max(0, Math.min(100, eu.tocVol ?? 60));

/** Muda o estado (fila, pausa, pular...) e manda para todos da chamada. */
function mudarTocador(f) {
  const s = st.toc ? { ...st.toc, fila: st.toc.fila.map((x) => ({ ...x })), pos: posAgora(st.toc) } : { fila: [], i: 0, tocando: false, pos: 0 };
  f(s);
  s.i = Math.max(0, Math.min(s.i, s.fila.length));
  if (s.i >= s.fila.length) { s.tocando = false; s.pos = 0; }
  Object.assign(s, { ts: Math.max(Date.now(), (st.toc?.ts || 0) + 1), por: eu.id }); // relógio adiantado de outro PC não trava o player
  st.toc = s;
  aplicarTocador();
  for (const par of st.pares.values()) enviarEstado(par);
}
function receberTocador(o) {
  const s = tocadorValido(o);
  if (!s || !st.sala) return;
  if (st.toc && !(s.ts > st.toc.ts || (s.ts === st.toc.ts && s.por > st.toc.por))) return;
  // título que este PC já leu do player e o outro ainda não tinha
  for (const x of s.fila) {
    const y = st.toc?.fila.find((z) => z.t === x.t && z.id === x.id);
    if (!x.tit) x.tit = y?.tit || null;
    if (y?.ao) x.ao = true; // este PC já viu que é live
  }
  st.toc = s;
  aplicarTocador();
}
/** Saiu da chamada: o tocador some (quem ficou continua). */
function sairTocador() { st.toc = null; toc.fora = false; aplicarTocador(); }
/** Sair do player só neste PC (os outros continuam): no lugar, um cartão com a prévia. Voltar abre no ponto da sala. */
function sairDoPlayer(sim) {
  if (!sim) toc.escondido = null;
  if (toc.fora === sim) { if (!sim) aplicarTocador(); return; }
  toc.fora = sim;
  som(sim ? 'fechar' : 'abrir');
  aplicarTocador();
}
const capaItem = (it) => it.t === 'yt' ? `https://i.ytimg.com/vi/${it.id}/hqdefault.jpg` : it.t === 'tw' ? `https://static-cdn.jtvnw.net/previews-ttv/live_user_${it.id}-640x360.jpg` : null;
function cartaoFora(it) {
  const c = el('div', 'toc-fora');
  const capa = capaItem(it);
  if (capa) { const img = el('img'); img.src = capa; img.alt = ''; img.draggable = false; img.onerror = () => img.remove(); c.append(img); }
  const meio = el('div', 'toc-fora-meio');
  const site = el('small', 'toc-site', SITES[it.t]);
  if (aoVivo(it)) site.append(el('span', 'toc-aovivo', 'Ao vivo'));
  toc.cartao = el('b', '', it.tit || nomeItem(it));
  const bt = el('button', 'btn primario', 'Assistir'); bt.type = 'button';
  bt.onclick = (e) => { e.stopPropagation(); sairDoPlayer(false); };
  meio.append(site, toc.cartao, bt);
  c.append(meio, botaoFecharPrevia(() => { toc.escondido = chaveItem(st.toc?.i); som('fechar'); aplicarTocador(); }));
  return c;
}
/** X no canto de uma prévia (do player ou de uma live): tira o cartão do palco. */
function botaoFecharPrevia(acao) {
  const x = el('button', 'fechar-previa'); x.type = 'button'; x.dataset.dica = 'Fechar'; x.setAttribute('aria-label', 'Fechar');
  x.append(icone('fechar'));
  x.onclick = (e) => { e.stopPropagation(); acao(); };
  return x;
}
/** Ao vivo pausado: a capa escurecida com "Pausado" (antes era só preto). */
function cartaoPausado(it) {
  const c = el('div', 'toc-pausado');
  const capa = capaItem(it);
  if (capa) { const img = el('img'); img.src = capa; img.alt = ''; img.draggable = false; img.onerror = () => img.remove(); c.append(img); }
  const meio = el('div', 'toc-pausado-meio'); meio.append(icone('pausar'), el('span', '', 'Pausado'));
  c.append(meio);
  return c;
}

// ------------------------------------------------------------ o player
function cmd(func, args = []) {
  const w = toc.frame?.contentWindow;
  if (!w || (toc.frame._t !== 'yt' && toc.frame._t !== 'sc')) return; // Twitch e Kick: o player deles manda
  if (/^(play|pause|seekTo)/.test(func)) toc.cmdEm = Date.now();
  if (func === 'seekTo') toc.seekEm = Date.now();
  if (toc.frame._t === 'yt') w.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
  else w.postMessage(JSON.stringify({ method: func, value: args[0] }), SC);
}
function criarFrame(it, pos) {
  fecharFrame();
  if (toc.fora) { suporte().replaceChildren(cartaoFora(it)); return; }
  suporte().querySelector('.toc-fora')?.remove();
  // ao vivo pausado: sem player (voltar abre de novo na ponta)
  if (aoVivo(it) && !st.toc?.tocando) { suporte().replaceChildren(cartaoPausado(it)); return; }
  suporte().querySelector('.toc-pausado')?.remove();
  const f = el('iframe');
  f._t = it.t;
  f.allow = 'autoplay; encrypted-media; fullscreen';
  f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  f.src = it.t === 'yt'
    ? `${YT}/embed/${it.id}?enablejsapi=1&autoplay=1&controls=1&disablekb=1&playsinline=1&rel=0&iv_load_policy=3${aoVivo(it) ? '' : '&start=' + Math.floor(pos)}&origin=${encodeURIComponent(location.origin)}`
    : it.t === 'tw' ? `${TW}/?channel=${it.id}&parent=${encodeURIComponent(location.hostname)}&autoplay=true&muted=false`
    : it.t === 'kk' ? `${KK}/${it.id}?autoplay=true&muted=false`
    : `${SC}/player/?url=${encodeURIComponent('https://soundcloud.com' + it.id)}&auto_play=true&visual=true&show_comments=false`;
  f.onload = () => {
    if (toc.frame !== f) return;
    // mudar o player de lugar na tela recarrega a página dele: conta como um player novo (com o estado antigo,
    // ele voltava a tocar sozinho e despausava a sala toda)
    Object.assign(toc, { tempo: null, estado: -1, vol: -1, criadoEm: Date.now() });
    if (f._t === 'yt') f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT);
  };
  Object.assign(toc, { frame: f, pronto: false, tempo: null, dur: 0, estado: -1, vol: -1, criadoEm: Date.now() });
  suporte().append(f);
  clearInterval(toc.timer);
  toc.timer = setInterval(sincronizar, 2000); // só existe com algo na fila
}
function fecharFrame() {
  clearInterval(toc.timer); toc.timer = 0;
  toc.frame?.remove();
  toc.holder?.querySelector('.toc-pausado')?.remove();
  toc.holder?.querySelector('.toc-fora')?.remove();
  Object.assign(toc, { cartao: null, frame: null, chave: null, pronto: false, tempo: null, dur: 0, estado: -1 });
}
/** Acerta o player com o estado: tocando/pausado, volume e posição (se passou de 2,5 s de diferença). */
function sincronizar() {
  const s = st.toc;
  if (!toc.pronto || !s || !itemAtual()) return;
  const alvo = posAgora(s);
  if (toc.vol !== tocVolume()) { toc.vol = tocVolume(); cmd('setVolume', [toc.vol]); }
  // tocar/pausar só quando o player está diferente (mandar sempre escondia o pausar feito na barra do YouTube)
  if (toc.frame._t === 'yt') { if (s.tocando ? toc.estado !== 1 && toc.estado !== 3 && toc.estado !== 0 : toc.estado !== 2) cmd(s.tocando ? 'playVideo' : 'pauseVideo'); }
  else cmd(s.tocando ? 'play' : 'pause');
  if (toc.tempo == null || aoVivo(itemAtual())) return;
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
    const s = st.toc, agora = Date.now(), nossa = agora - toc.cmdEm < 1800 || agora - toc.criadoEm < 4000; // abrindo: o autoplay não conta
    if (Number.isFinite(i.duration) && i.duration > 0) toc.dur = i.duration;
    if (it && !it.ao && i.videoData?.isLive === true) { it.ao = true; renderTocador(); } // live: para de acertar a posição
    if (Number.isFinite(i.currentTime)) {
      // pulou na barra do YouTube: vale para todos (o que este app mandou não conta)
      if (s && it && !aoVivo(it) && toc.tempo != null && !nossa && agora - toc.tempoEm < 1500 && toc.estado !== 3) {
        const esperado = toc.tempo + (toc.estado === 1 ? (agora - toc.tempoEm) / 1000 : 0);
        if (Math.abs(i.currentTime - esperado) > 3) { toc.tempo = i.currentTime; toc.tempoEm = agora; mudarTocador((x) => { x.pos = i.currentTime; }); return; }
      }
      toc.tempo = i.currentTime; toc.tempoEm = agora;
    }
    if (it && !it.tit && typeof i.videoData?.title === 'string' && i.videoData.title) { it.tit = texto(i.videoData.title, 100); renderTocador(); }
    if (Number.isInteger(i.playerState)) {
      const antes = toc.estado;
      toc.estado = i.playerState;
      // pausou ou voltou a tocar na barra do YouTube: vale para todos
      if (s && it && !nossa && antes !== i.playerState) {
        if (i.playerState === 2 && s.tocando) mudarTocador((x) => { x.tocando = false; });
        else if (i.playerState === 1 && !s.tocando && antes !== -1) mudarTocador((x) => { x.tocando = true; });
      }
    }
    if (i.playerState === 0) fimDoItem();
  } else {
    if (d.method === 'ready') {
      toc.pronto = true;
      for (const ev of ['playProgress', 'finish']) cmd('addEventListener', [ev]);
      cmd('getCurrentSound'); cmd('getDuration');
      const s = st.toc;
      if (s) cmd('seekTo', [posAgora(s) * 1000]);
      sincronizar();
    } else if (d.method === 'playProgress' && Number.isFinite(d.value?.currentPosition)) { toc.tempo = d.value.currentPosition / 1000; toc.tempoEm = Date.now(); }
    else if (d.method === 'finish') fimDoItem();
    else if (d.method === 'getDuration' && d.value > 0) toc.dur = d.value / 1000;
    else if (d.method === 'getCurrentSound' && it && !it.tit && typeof d.value?.title === 'string') { it.tit = texto(d.value.title, 100); renderTocador(); }
  }
});
/** Acabou: o próximo da fila (todos chegam à mesma conta; vale o mais novo). */
function fimDoItem() {
  const i = st.toc?.i;
  if (i == null || toc.chave !== chaveItem(i)) return;
  toc.chave = 'fim';
  mudarTocador((s) => { if (s.i === i) { s.i = i + 1; s.pos = inicioDe(s.fila[s.i]); } });
}
const chaveItem = (i) => { const it = st.toc?.fila[i]; return it ? `${i}:${it.t}:${it.id}` + (aoVivo(it) && !st.toc.tocando ? ':p' : '') : null; };
/** Ao vivo travou ou ficou para trás: abre o player de novo, na ponta (só neste PC). */
function voltarAoVivo() { toc.chave = null; aplicarTocador(); }
/** Mudar a posição pela barra do painel: vale para todos. */
function irPara(seg) {
  mudarTocador((x) => { x.pos = Math.max(0, seg); });
  if (toc.frame?._t === 'yt') cmd('seekTo', [Math.max(0, seg), true]); else cmd('seekTo', [Math.max(0, seg) * 1000]);
  toc.tempo = Math.max(0, seg); toc.tempoEm = Date.now();
}

/** O player fica num suporte que muda de lugar: no palco (Vídeo, dentro de uma tela) ou escondido fora da tela
 * (Só áudio). Mudar de lugar recarrega o player, e ele volta para a posição da sala sozinho. */
function suporte() { return (toc.holder ||= el('div', 'toc-frame')); }
function aplicarTocador() {
  const it = itemAtual();
  const chave = it ? chaveItem(st.toc.i) + (toc.fora ? ':fora' : '') : null;
  if (!it) fecharFrame(); // quem saiu continua fora (só a prévia) até clicar em Assistir, mesmo com o próximo da fila
  else if (toc.chave !== chave || (!toc.frame && !toc.fora)) { criarFrame(it, posAgora(st.toc)); toc.chave = chave; }
  else sincronizar();
  if (toc.rot && it) toc.rot.textContent = it.tit || nomeItem(it);
  if (toc.cartao && it) toc.cartao.textContent = it.tit || nomeItem(it);
  suporte().closest('.tela')?.classList.toggle('fora', toc.fora);
  atualizarMidia(); // coloca ou tira a tela do palco
  // Só áudio (ou a tela saiu do palco): o suporte vai para fora da tela, tocando
  if (it && !suporte().isConnected) ($('toc-oculto') || document.body.appendChild(Object.assign(el('div'), { id: 'toc-oculto' }))).append(suporte());
  if (!it) toc.holder?.remove();
  renderTocador();
}
/** Para o palco (quererMidia): o player, se estiver no modo Vídeo. */
// fora do player com a prévia fechada (X): some do palco até a próxima música ou até voltar a assistir
const tocadorNoPalco = () => !!(itemAtual() && eu.tocVideo !== false && !(toc.fora && toc.escondido && toc.escondido === chaveItem(st.toc.i)));
function criarTileTocador() {
  const box = el('div', 'tela tocador');
  const it = itemAtual();
  toc.rot = el('div', 'tela-rotulo', it?.tit || nomeItem(it));
  // sair só para mim (os outros continuam vendo)
  const sair = el('button', 'sair-live'); sair.type = 'button';
  sair.append(icone('sair'), el('span', '', 'Sair'));
  sair.onclick = (e) => { e.stopPropagation(); sairDoPlayer(true); };
  box.classList.toggle('fora', toc.fora);
  box.append(suporte(), toc.rot, sair);
  box._rotulo = toc.rot;
  $('telas').append(box);
  return box;
}

const relogioToc = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const nomeItem = (it) => (!it ? 'YouTube' : it.t === 'tw' || it.t === 'kk' ? SITES[it.t] + ' · ' + it.id : SITES[it.t]);

// ------------------------------------------------------------ painel (botão de play no chat da sala)
function abrirTocador(botao) {
  abrirPainelExtra(botao, 'painel-toc', (p) => { p._tocador = true; desenharPainelTocador(p); });
}
function renderTocador() {
  // o botão só aparece no chat da chamada em que estou (canal, ou a conversa na chamada privada)
  for (const x of document.querySelectorAll('.btn-tocador')) { x.classList.toggle('oculto', !st.sala || x._conv?.() !== convDaSala()); x.classList.toggle('ligado', !!itemAtual()); }
  // arrastando a barra do vídeo ou o volume: não refaz o painel no meio (o arraste perdia o lugar e o pulo não acontecia)
  if (painelExtra?._tocador && !painelExtra._arrastando) desenharPainelTocador(painelExtra);
}
function desenharPainelTocador(p) {
  const foco = document.activeElement?.classList.contains('toc-link') ? document.activeElement.value : null;
  p.replaceChildren();
  const topo = el('div', 'extra-topo'); topo.append(el('span', 'rotulo-secao', 'Tocar na sala'));
  const add = el('form', 'toc-add');
  const link = el('input', 'toc-link'); link.placeholder = 'Link do YouTube, SoundCloud, Twitch ou Kick'; link.setAttribute('aria-label', link.placeholder); link.maxLength = 300;
  const ok = el('button', 'btn pequeno primario', 'Adicionar'); ok.type = 'submit';
  add.append(link, ok);
  add.onsubmit = (e) => {
    e.preventDefault();
    const it = linkTocavel(link.value);
    if (!it) { aviso('Link do YouTube, SoundCloud, Twitch ou Kick.', true); return; }
    if ((st.toc?.fila.length || 0) - (st.toc?.i || 0) >= TOC_FILA_MAX) { aviso('Fila cheia.', true); return; }
    if (st.toc?.fila.slice(st.toc.i).some((x) => x.t === it.t && x.id === it.id)) { aviso('Já está na fila.', true); return; }
    link.value = '';
    mudarTocador((s) => {
      // o que já tocou sai da lista (a fila não cresce sem fim)
      if (s.i > 0) { s.fila = s.fila.slice(s.i); s.i = 0; }
      const vazia = s.i >= s.fila.length;
      s.fila.push({ ...it, tit: null, por: eu.id });
      if (vazia) { s.tocando = true; s.pos = inicioDe(it); }
    });
  };
  p.append(topo, add);
  const s = st.toc, it = itemAtual();
  if (it) {
    const agora = el('div', 'toc-agora');
    const info = el('div', 'toc-info');
    const site = el('small', 'toc-site', SITES[it.t]);
    if (aoVivo(it)) site.append(el('span', 'toc-aovivo', 'Ao vivo'));
    info.append(site, el('b', '', it.tit || (it.t === 'tw' || it.t === 'kk' ? it.id : 'Carregando…')));
    const quem = it.por && (it.por === eu.id ? eu.nome : st.presenca.get(it.por)?.nome);
    if (quem) info.append(el('small', '', 'Pedido por ' + quem));
    const bt = el('div', 'toc-botoes');
    const tp = botaoIcone(s.tocando ? 'pausar' : 'tocar', s.tocando ? 'Pausar' : 'Tocar');
    tp.onclick = () => mudarTocador((x) => { x.tocando = !x.tocando; });
    const pula = botaoIcone('pular', 'Pular');
    pula.onclick = () => mudarTocador((x) => { x.i++; x.pos = inicioDe(x.fila[x.i]); x.tocando = true; });
    const para = botaoIcone('pararToc', 'Parar');
    para.onclick = () => mudarTocador((x) => { x.fila = []; x.i = 0; });
    bt.append(tp, pula, para);
    if (aoVivo(it) && s.tocando) {
      const vivo = botaoIcone('aoVivo', 'Voltar ao vivo');
      vivo.onclick = voltarAoVivo;
      bt.prepend(vivo);
    }
    // ondas: o som do YouTube/SoundCloud fica no player deles (o app não lê), então elas seguem o tocar/pausar
    const ondas = el('span', 'toc-ondas' + (s.tocando ? ' tocando' : '')); for (let i = 0; i < 7; i++) ondas.append(el('i'));
    agora.append(ondas, info, bt);
    // barra de tempo (vídeo e música; live não tem): arrastar muda para todos
    let barra = null;
    if (!aoVivo(it)) {
      barra = el('div', 'toc-tempo');
      const ini = el('small'), fim = el('small'), r = el('input'); r.type = 'range'; r.min = 0; r.step = 1; r.setAttribute('aria-label', 'Posição');
      let mexendo = false;
      r.oninput = () => { mexendo = p._arrastando = true; ini.textContent = relogioToc(+r.value); };
      r.onchange = () => { mexendo = p._arrastando = false; irPara(+r.value); };
      r.onblur = () => { mexendo = p._arrastando = false; };
      barra.append(ini, r, fim);
      const pintar = () => {
        const dur = toc.dur, pos = Math.min(dur || Infinity, posAgora(st.toc || s));
        barra.classList.toggle('sem-dur', !dur);
        if (mexendo) return;
        r.max = Math.max(1, Math.round(dur)); r.value = Math.round(pos);
        ini.textContent = relogioToc(pos); fim.textContent = dur ? relogioToc(dur) : '';
      };
      pintar();
      const v = setInterval(() => (barra.isConnected ? pintar() : clearInterval(v)), 1000); // só com o painel aberto
    }
    // do próprio PC: Vídeo / Só áudio e volume
    const meu = el('div', 'toc-meu');
    const seg = el('div', 'segmentos pequeno');
    for (const [v, nome] of [[true, 'Vídeo'], [false, 'Só áudio']]) {
      const b = el('button', 'segmento' + ((eu.tocVideo !== false) === v ? ' sel' : ''), nome); b.type = 'button';
      b.onclick = () => { if ((eu.tocVideo !== false) === v) return; eu.tocVideo = v; salvarEmBreve(); aplicarTocador(); };
      seg.append(b);
    }
    const vol = el('input'); vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = tocVolume(); vol.setAttribute('aria-label', 'Volume');
    vol.oninput = () => { p._arrastando = true; eu.tocVol = +vol.value; cmd('setVolume', [eu.tocVol]); };
    vol.onchange = () => { p._arrastando = false; salvarEmBreve(); };
    vol.onblur = () => { p._arrastando = false; };
    const vi = el('span', 'toc-vol-ic'); vi.append(icone('volume'));
    // Twitch e Kick: o volume fica no player deles
    if (it.t === 'tw' || it.t === 'kk') meu.append(seg); else meu.append(seg, vi, vol);
    // sair só neste PC (os outros continuam); voltar entra no mesmo ponto da sala
    const sai = el('button', 'btn pequeno' + (toc.fora ? ' primario' : ''), toc.fora ? 'Entrar' : 'Sair'); sai.type = 'button';
    if (!toc.fora) sai.dataset.dica = 'Só para você';
    sai.onclick = () => sairDoPlayer(!toc.fora);
    meu.append(sai);
    p.append(agora, ...(barra ? [barra] : []), meu);
    const prox = s.fila.slice(s.i + 1);
    if (prox.length) {
      const l = el('div', 'toc-fila');
      l.append(el('span', 'rotulo-secao', `A seguir · ${prox.length}`));
      prox.forEach((x, k) => {
        const j = s.i + 1 + k;
        const linha = el('div', 'toc-item');
        linha.append(el('span', 'toc-item-nome', x.tit || SITES[x.t] + ' · ' + (x.t === 'sc' ? x.id.slice(1) : x.id)));
        // tocar agora: o item passa para a frente e o que tocava fica para trás
        const ja = botaoIcone('tocar', 'Tocar agora');
        ja.onclick = () => mudarTocador((y) => {
          if (y.fila[j]?.id !== x.id) return;
          const [item] = y.fila.splice(j, 1);
          y.fila.splice(y.i + 1, 0, item);
          y.i++; y.pos = inicioDe(item); y.tocando = true;
        });
        const tira = botaoIcone('fechar', 'Tirar da fila');
        tira.onclick = () => mudarTocador((y) => { if (y.fila[j]?.id === x.id) y.fila.splice(j, 1); });
        linha.append(ja, tira);
        l.append(linha);
      });
      p.append(l);
    }
  } else p.append(el('div', 'extra-vazio', 'Nada tocando.'));
  if (foco != null) { link.value = foco; link.focus(); }
}

Object.assign(ICONES, {
  pular: '<path class="d" d="M5 5.2v13.6a.8.8 0 0 0 1.2.7l9.3-6.8a.8.8 0 0 0 0-1.4L6.2 4.5A.8.8 0 0 0 5 5.2Z"/><path d="M5 5.2v13.6a.8.8 0 0 0 1.2.7l9.3-6.8a.8.8 0 0 0 0-1.4L6.2 4.5A.8.8 0 0 0 5 5.2Z"/><path d="M19 5v14"/>',
  aoVivo: '<circle class="d" cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="3"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  pararToc: '<rect class="d" x="5.5" y="5.5" width="13" height="13" rx="2.5"/><rect x="5.5" y="5.5" width="13" height="13" rx="2.5"/>',
});
