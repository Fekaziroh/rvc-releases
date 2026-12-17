'use strict';
// Passar o controle (como o Remote Play Together): quem transmite escolhe quem joga junto.
// Cada jogador pode ter teclado e mouse e/ou um controle de Xbox virtual (ViGEmBus); a ordem da lista é a ordem dos jogadores.
// A entrada vai pelo canal 'entrada' do par (rede.js) e o Rust aplica (controle.rs): teclado e mouse só no que está sendo transmitido.

const VIGEM_URL = 'https://github.com/nefarius/ViGEmBus/releases/latest';
const JOG_MAX = 7;

// ------------------------------------------------------------ quem transmite
// st.jogadores: [{ id, tm, pad }] na ordem dos jogadores (você é o Jogador 1)
const podePassarControle = () => !!(st.nativo?.compartilhando && !st.soAudio && st.fonteSel);
const jogadorDe = (id) => (st.jogadores || []).find((j) => j.id === id);
/** Índice do controle virtual de cada um: a ordem só entre quem tem o controle ligado. */
const slotPad = (id) => (st.jogadores || []).filter((j) => j.pad).findIndex((j) => j.id === id);
/** O que vai no estado para cada par (rede.js, enviarEstado). */
function ctrlPara(id) {
  const k = (st.jogadores || []).findIndex((j) => j.id === id);
  if (k < 0) return undefined;
  const j = st.jogadores[k];
  return { tm: j.tm, pad: j.pad && st.vigem === true, n: k + 2 };
}
let vigemPedido = null;
async function conferirVigem() {
  if (st.vigem === undefined) st.vigem = await (vigemPedido ||= invoke('controle_vigem').catch(() => false));
  return st.vigem;
}
/** Liga ou desliga os controles virtuais. Mudanças seguidas não correm juntas (a resposta antiga chegava depois
 *  da nova e deixava o número errado): enquanto uma roda, a próxima espera e usa a lista do fim. */
let padsAndando = null, padsDeNovo = false;
function acertarPads() {
  if (padsAndando) { padsDeNovo = true; return padsAndando; }
  padsAndando = (async () => {
    do {
      padsDeNovo = false;
      const n = (st.jogadores || []).filter((j) => j.pad).length;
      try { st.padsLigados = await invoke('controle_pads', { n }); } catch (e) { registrar('erro', 'controle virtual: ' + e); st.padsLigados = 0; }
    } while (padsDeNovo);
  })().finally(() => { padsAndando = null; });
  return padsAndando;
}
/** Mudou a lista: avisa todos, acerta os controles virtuais e redesenha. */
async function aplicarJogadores() {
  const n = (st.jogadores || []).filter((j) => j.pad).length;
  if (n || st.padsLigados) {
    if (await conferirVigem()) await acertarPads();
  }
  for (const par of st.pares.values()) enviarEstado(par);
  render();
}
function mudarJogador(id, campo, valor) {
  if (!podePassarControle() || !st.pares.has(id)) return;
  st.jogadores ||= [];
  let j = jogadorDe(id);
  if (!j) {
    if (st.jogadores.length >= JOG_MAX) { aviso('Limite de jogadores.', true); return; }
    j = { id, tm: false, pad: false };
    st.jogadores.push(j);
    registrar('info', 'passou o controle');
  }
  if (campo === 'tm' && !valor) invoke('soltar_controle').catch(() => {});
  j[campo] = valor;
  if (!j.tm && !j.pad) st.jogadores = st.jogadores.filter((x) => x !== j);
  aplicarJogadores();
}
/** Pelo menu da pessoa: entra com tudo ligado. */
function passarControle(id) {
  if (jogadorDe(id)) return;
  st.bolhaJog = true; // mostra a bolha dos Jogadores na sua prévia
  mudarJogador(id, 'tm', true);
  mudarJogador(id, 'pad', true);
}
function tirarControle(id) {
  if (!st.jogadores?.length) return;
  st.jogadores = id ? st.jogadores.filter((j) => j.id !== id) : [];
  invoke('soltar_controle').catch(() => {});
  aplicarJogadores();
}
function moverJogador(id, d) {
  const a = st.jogadores, i = a.findIndex((j) => j.id === id), k = i + d;
  if (i < 0 || k < 0 || k >= a.length) return;
  [a[i], a[k]] = [a[k], a[i]];
  aplicarJogadores();
}
const gpValido = (g) => g && [g.b, g.lt, g.rt].every((v) => Number.isInteger(v) && v >= 0) && g.b <= 0xFFFF && g.lt <= 255 && g.rt <= 255
  && [g.lx, g.ly, g.rx, g.ry].every((v) => Number.isInteger(v) && v >= -32768 && v <= 32767);
function receberEntrada(par, dado) {
  const j = jogadorDe(par.id);
  if (!j || !podePassarControle() || typeof dado !== 'string' || dado.length > 8000) return;
  let evs;
  try { evs = JSON.parse(dado); } catch { return; }
  if (!Array.isArray(evs) || evs.length > 64) return;
  const gp = evs.filter((e) => e?.t === 'gp').pop();
  const s = slotPad(par.id);
  if (gp && j.pad && s >= 0 && s < (st.padsLigados || 0) && gpValido(gp)) invoke('controle_pad', { i: s, g: gp }).catch(() => {});
  const tm = j.tm ? evs.filter((e) => e && e.t !== 'gp') : [];
  if (tm.length) invoke('injetar_controle', { fonte: st.fonteSel.id, evs: tm }).then((ok) => { if (ok === false && tm.some((e) => e.t !== 'ku' && e.t !== 'bu')) avisarControleFora(); }).catch(() => {});
}
/** Teclado e mouse só caem no que está sendo transmitido, com ele na frente. Avisa quem transmite (no máximo a cada 20 s). */
let controleForaEm = 0;
function avisarControleFora() {
  if (Date.now() - controleForaEm < 20000) return;
  controleForaEm = Date.now();
  aviso('Deixe o que está transmitindo na frente para o controle funcionar.');
}
/** Chamado no render: a live acabou ou alguém saiu -> sai da lista. E a barra de aviso. */
function renderControle() {
  if (st.jogadores?.length) {
    if (!podePassarControle()) { tirarControle(); return; }
    if (st.jogadores.some((j) => !st.pares.has(j.id))) { st.jogadores = st.jogadores.filter((j) => st.pares.has(j.id)); invoke('soltar_controle').catch(() => {}); aplicarJogadores(); return; }
  }
  renderBolhaJogadores();
  // quem assiste: o controle foi tirado
  if (jogo.box && !(jogo.box.isConnected && podeJogar(jogo.box))) pararDeJogar();
  else if (jogo.box) { atualizarModoJogo(); atualizarSobrepor(); }
  for (const b of document.querySelectorAll('.tela .btn-jogar')) b.classList.toggle('oculto', !podeJogar(b.closest('.tela')));
}
/** Na sua prévia da live: o ícone de controle no canto abre os Jogadores numa bolha de vidro (como as do Início); ocultar volta ao ícone. */
function renderBolhaJogadores() {
  const minha = podePassarControle() && (st.midia?.get('n:eu') || st.midia?.get('t:eu'));
  let ic = document.querySelector('.jog-canto');
  if (!minha) { ic?.remove(); document.querySelector('.bolha-jog')?.remove(); return; }
  if (!ic) {
    ic = el('button', 'jog-canto'); ic.type = 'button'; ic.append(icone('controle'), el('span', 'jog-conta'));
    ic.onclick = (e) => { e.stopPropagation(); st.bolhaJog = !st.bolhaJog; if (st.bolhaJog) conferirVigem().then(renderBolhaJogadores); renderBolhaJogadores(); };
  }
  if (ic.parentElement !== minha) minha.append(ic);
  const n = st.jogadores?.length || 0;
  ic.dataset.dica = 'Jogadores'; ic.setAttribute('aria-label', 'Jogadores'); ic.setAttribute('aria-expanded', String(!!st.bolhaJog));
  ic.classList.toggle('ligado', !!n); ic.querySelector('.jog-conta').textContent = n ? String(n + 1) : '';
  let b = document.querySelector('.bolha-jog');
  if (!st.bolhaJog) { if (b) { const v = b; v.classList.add('saindo'); setTimeout(() => v.remove(), 180); } return; }
  if (!b || b.classList.contains('saindo')) { b?.remove(); b = el('div', 'bolha-jog'); b.addEventListener('click', (e) => e.stopPropagation()); b.addEventListener('dblclick', (e) => e.stopPropagation()); }
  if (b.parentElement !== minha) minha.append(b);
  // só redesenha se algo mudou (render roda toda hora e refazer tirava o clique do meio)
  const chave = JSON.stringify([st.jogadores, [...st.pares.values()].map((p) => [p.id, p.nome]), st.vigem, eu.nome]);
  if (b._chave !== chave) { b._chave = chave; desenharJogadores(b); }
}
function desenharJogadores(p) {
  p.replaceChildren();
  const topo = el('div', 'extra-topo'); topo.append(el('span', 'rotulo-secao', 'Jogadores'));
  if (st.jogadores?.length) { const t = el('button', 'btn pequeno perigo', 'Tirar'); t.type = 'button'; t.title = 'Tirar o controle de todos'; t.onclick = () => tirarControle(); topo.append(t); }
  const oc = botaoIcone('setaBaixo', 'Ocultar'); oc.classList.add('jog-ocultar'); oc.onclick = () => { st.bolhaJog = false; renderBolhaJogadores(); };
  topo.append(oc);
  const lista = el('div', 'jog-lista');
  const eu1 = el('div', 'jog-linha'); eu1.append(el('span', 'jog-n', '1'), el('b', 'jog-nome', eu.nome), el('small', 'jog-sub', 'Você'));
  lista.append(eu1);
  const ativos = (st.jogadores || []).map((j) => st.pares.get(j.id)).filter(Boolean);
  const outros = [...st.pares.values()].filter((par) => !jogadorDe(par.id));
  for (const par of [...ativos, ...outros]) {
    const j = jogadorDe(par.id), k = ativos.indexOf(par);
    const l = el('div', 'jog-linha' + (j ? '' : ' fora'));
    l.append(el('span', 'jog-n', j ? String(k + 2) : ''), el('b', 'jog-nome', par.nome));
    const bts = el('div', 'jog-botoes');
    const alterna = (campo, ic, titulo) => {
      const b = botaoIcone(ic, titulo); b.classList.toggle('ligado', !!j?.[campo]); b.setAttribute('aria-pressed', String(!!j?.[campo]));
      b.onclick = () => {
        if (campo === 'pad' && !j?.pad && st.vigem === false) { aviso('O controle precisa do driver ViGEmBus para funcionar.', true); return; }
        mudarJogador(par.id, campo, !j?.[campo]);
      };
      return b;
    };
    bts.append(alterna('tm', 'teclado', 'Teclado e mouse'), alterna('pad', 'controle', 'Controle'));
    const sobe = botaoIcone('setaCima', 'Subir'); sobe.disabled = !j || k === 0; sobe.onclick = () => moverJogador(par.id, -1);
    const desce = botaoIcone('setaBaixo', 'Descer'); desce.disabled = !j || k === ativos.length - 1; desce.onclick = () => moverJogador(par.id, 1);
    bts.append(sobe, desce);
    l.append(bts);
    lista.append(l);
  }
  if (!st.pares.size) lista.append(el('div', 'extra-vazio', 'Ninguém na chamada.'));
  p.append(topo, lista);
  if (st.vigem === false) {
    const v = el('div', 'jog-vigem');
    const b = el('button', 'btn pequeno', 'Baixar'); b.type = 'button';
    // depois de instalar, confere de novo
    b.onclick = () => { invoke('abrir_link', { url: VIGEM_URL }).catch(() => {}); st.vigem = undefined; vigemPedido = null; };
    v.append(el('span', '', 'O controle precisa do driver ViGEmBus para funcionar.'), b);
    p.append(v);
  }
}

// ------------------------------------------------------------ quem assiste
/** Jogando em tela cheia: quem está na chamada num canto (foto e nome apagados; acende quando fala). */
function atualizarSobrepor() {
  const box = jogo.box, o = eu.sobrepor || {};
  const quer = box && document.fullscreenElement === box && o.ligado !== false;
  for (const x of document.querySelectorAll('.sobrepor')) if (!quer || x.parentElement !== box) x.remove();
  if (!quer) return;
  let s = box.querySelector('.sobrepor');
  if (!s) { s = el('div', 'sobrepor'); box.append(s); }
  s.className = 'sobrepor p-' + (/^(se|sd|ie|id)$/.test(o.pos) ? o.pos : 'se');
  const membros = membrosDaSala(), chave = JSON.stringify(membros.map((p) => [p.id, p.nome, p.fotoId]));
  if (s._chave === chave) return;
  s._chave = chave;
  s.replaceChildren(...membros.map((p) => { const d = el('div'); d.dataset.id = p.id; d.append(avatar(p), el('span', '', p.nome || ''));
    d.classList.toggle('falando', falandoAgora.has(p.id)); return d; }));
}
/** Chamado pelo medidor de voz: acende quem está falando na sobreposição. */
const falandoAgora = new Set();
function sobreporFalando(id, falando) {
  if (falandoAgora.has(id) === falando) return; // o medidor chama a cada 120 ms: só mexe na página quando muda
  if (falando) falandoAgora.add(id); else falandoAgora.delete(id);
  document.querySelector(`.sobrepor > [data-id="${CSS.escape(id)}"]`)?.classList.toggle('falando', falando);
}
document.addEventListener('fullscreenchange', () => atualizarSobrepor());
/** Só na tela com a imagem da live (não no convite), de quem passou o controle. */
const podeJogar = (box) => !!(box && (box._visor || box._video) && box._par?.remoto?.ctrl);
const jogo = { box: null, fila: [], teclas: new Set(), botoes: new Set(), quadro: 0, gp: '', laco: 0 };
/** Botão "Jogar" na tela de quem passou o controle (palco.js chama em cada tela de outra pessoa). */
function botaoJogar(box) {
  const b = botaoTela('controle', 'Jogar', () => (jogo.box === box ? pararDeJogar() : comecarAJogar(box)));
  b.classList.add('btn-jogar');
  if (!podeJogar(box)) b.classList.add('oculto');
  return b;
}
function mandarJogo(ev) {
  const f = jogo.fila, u = f[f.length - 1];
  // movimentos seguidos viram um só (no máximo um envio por quadro)
  if ((ev.t === 'mm' || ev.t === 'gp') && u?.t === ev.t) f[f.length - 1] = ev;
  else if (ev.t === 'mr' && u?.t === 'mr') { u.x += ev.x; u.y += ev.y; } else f.push(ev);
  if (!jogo.quadro) jogo.quadro = requestAnimationFrame(() => enviarJogo(jogo.box?._par));
}
function enviarJogo(par) {
  cancelAnimationFrame(jogo.quadro); jogo.quadro = 0;
  while (par?.dcIn?.readyState === 'open' && jogo.fila.length) par.dcIn.send(JSON.stringify(jogo.fila.splice(0, 64)));
  jogo.fila.length = 0;
}
function soltarTudo() {
  for (const c of jogo.teclas) mandarJogo({ t: 'ku', c });
  for (const b of jogo.botoes) mandarJogo({ t: 'bu', b });
  jogo.teclas.clear(); jogo.botoes.clear();
}
/** Ponto do mouse -> 0..1 dentro da imagem (a tela usa object-fit: contain, com faixas pretas). */
function pontoNaImagem(box, e) {
  const m = box._visor?.canvas || box._video;
  const w = m.width || m.videoWidth, h = m.height || m.videoHeight, r = m.getBoundingClientRect();
  if (!w || !h) return null;
  const k = Math.min(r.width / w, r.height / h), x0 = r.left + (r.width - w * k) / 2, y0 = r.top + (r.height - h * k) / 2;
  return { x: (e.clientX - x0) / (w * k), y: (e.clientY - y0) / (h * k) };
}
// Gamepad (mapeamento padrão do navegador) -> botões do Xbox (6 e 7 são os gatilhos, que vão à parte)
const GP_BOTOES = [0x1000, 0x2000, 0x4000, 0x8000, 0x0100, 0x0200, 0, 0, 0x0020, 0x0010, 0x0040, 0x0080, 0x0001, 0x0002, 0x0004, 0x0008];
// ruído do analógico parado (abaixo de 5%) vira zero: senão mandava um relatório por quadro sem ninguém mexer
const eixo = (v) => (Math.abs(v || 0) < 0.05 ? 0 : Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
/** Leitura do controle de quem assiste -> relatório do Xbox. */
function relatorioControle(g) {
  let b = 0;
  GP_BOTOES.forEach((bit, i) => { if (bit && g.buttons[i]?.pressed) b |= bit; });
  return { t: 'gp', b, lt: Math.round((g.buttons[6]?.value || 0) * 255), rt: Math.round((g.buttons[7]?.value || 0) * 255),
    lx: eixo(g.axes[0]), ly: eixo(-g.axes[1]), rx: eixo(g.axes[2]), ry: eixo(-g.axes[3]) };
}
function lerControle() {
  jogo.laco = 0;
  if (!jogo.box || !jogo.box._par?.remoto?.ctrl?.pad) return;
  const g = [...(navigator.getGamepads?.() || [])].find((x) => x?.connected);
  if (g) {
    const r = relatorioControle(g), k = JSON.stringify(r);
    if (k !== jogo.gp) { jogo.gp = k; mandarJogo(r); }
  } else if (jogo.gp) { jogo.gp = ''; mandarJogo({ t: 'gp', b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 }); } // desconectou: solta tudo (senão o analógico ficava preso)
  // só existe jogando com o controle liberado; sem controle ligado, olha 2 vezes por segundo (a 60 qps gastava ~6% de um núcleo à toa)
  if (g) jogo.laco = requestAnimationFrame(lerControle);
  else { const t = setTimeout(() => { if (jogo.laco === -t) jogo.laco = requestAnimationFrame(lerControle); }, 500); jogo.laco = -t; }
}
/** O dono da live mudou o que você pode usar: liga/desliga a leitura do controle e mostra o número do jogador. */
function atualizarModoJogo() {
  const c = jogo.box?._par?.remoto?.ctrl;
  if (c?.pad && !jogo.laco) jogo.laco = requestAnimationFrame(lerControle);
  if (!c?.tm) soltarTudo();
  if (jogo.box && c?.n) jogo.box.dataset.jogador = `Jogador ${c.n}`;
}
function comecarAJogar(box) {
  if (jogo.box) pararDeJogar();
  jogo.box = box;
  box.classList.add('jogando');
  box.tabIndex = 0;
  box.focus();
  const m = box._visor?.canvas || box._video;
  const tm = () => !!box._par?.remoto?.ctrl?.tm;
  const btn = (e) => (e.button === 1 ? 1 : e.button === 2 ? 2 : 0);
  const h = jogo.h = {
    kd: (e) => { if (e.ctrlKey && e.altKey && e.code === 'KeyQ') { pararDeJogar(); return; } if (!tm()) return; e.preventDefault(); e.stopPropagation(); jogo.teclas.add(e.code); mandarJogo({ t: 'kd', c: e.code }); },
    ku: (e) => { if (!jogo.teclas.has(e.code)) return; e.preventDefault(); e.stopPropagation(); jogo.teclas.delete(e.code); mandarJogo({ t: 'ku', c: e.code }); },
    mm: (e) => {
      if (!tm()) return;
      if (document.pointerLockElement === m) { if (e.movementX || e.movementY) mandarJogo({ t: 'mr', x: e.movementX, y: e.movementY }); return; }
      const p = pontoNaImagem(box, e);
      if (p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) mandarJogo({ t: 'mm', ...p });
    },
    md: (e) => { if (!tm() || e.button > 2 || e.target.closest('button, input')) return; e.preventDefault(); box.focus(); h.mm(e); jogo.botoes.add(btn(e)); mandarJogo({ t: 'bd', b: btn(e) }); },
    mu: (e) => { if (jogo.botoes.delete(btn(e))) mandarJogo({ t: 'bu', b: btn(e) }); },
    w: (e) => { if (!tm()) return; e.preventDefault(); if (!e.deltaY) return; mandarJogo({ t: 'w', d: e.deltaY < 0 ? 120 : -120 }); },
    // a janela some (minimizou, foi para o jogo): solta tudo na hora, sem esperar o próximo quadro, que pode nem vir
    blur: () => { soltarTudo(); if (jogo.gp) { jogo.gp = ''; mandarJogo({ t: 'gp', b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 }); } enviarJogo(box._par); },
    menu: (e) => { if (tm()) e.preventDefault(); },
  };
  box.addEventListener('keydown', h.kd, true); box.addEventListener('keyup', h.ku, true);
  m.addEventListener('mousemove', h.mm); m.addEventListener('mousedown', h.md);
  addEventListener('mouseup', h.mu); m.addEventListener('wheel', h.w, { passive: false });
  m.addEventListener('contextmenu', h.menu); box.addEventListener('blur', h.blur);
  box._dblAntes = box.ondblclick; box.ondblclick = null;
  // mouse preso (jogo em primeira pessoa): botão na tela; Esc solta
  const prender = botaoTela('mira', 'Prender o mouse', () => m.requestPointerLock?.());
  prender.classList.add('btn-prender');
  box.querySelector('.tela-ctrl')?.prepend(prender);
  for (const b of box.querySelectorAll('.btn-jogar')) { b.title = 'Parar de jogar'; b.classList.add('ligado'); }
  atualizarModoJogo();
  aviso('Jogando. Ctrl+Alt+Q para sair.', 'ok');
}
function pararDeJogar() {
  const box = jogo.box, h = jogo.h;
  if (!box) return;
  soltarTudo();
  if (jogo.gp) mandarJogo({ t: 'gp', b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 });
  jogo.gp = '';
  enviarJogo(box._par); // soltar tudo vai agora, antes de sair
  if (jogo.laco < 0) clearTimeout(-jogo.laco); else cancelAnimationFrame(jogo.laco); jogo.laco = 0;
  const m = box._visor?.canvas || box._video;
  if (document.pointerLockElement === m) document.exitPointerLock();
  box.removeEventListener('keydown', h.kd, true); box.removeEventListener('keyup', h.ku, true);
  m?.removeEventListener('mousemove', h.mm); m?.removeEventListener('mousedown', h.md);
  removeEventListener('mouseup', h.mu); m?.removeEventListener('wheel', h.w);
  m?.removeEventListener('contextmenu', h.menu); box.removeEventListener('blur', h.blur);
  box.ondblclick = box._dblAntes;
  box.querySelector('.btn-prender')?.remove();
  for (const b of box.querySelectorAll('.btn-jogar')) { b.title = 'Jogar'; b.classList.remove('ligado'); }
  box.classList.remove('jogando');
  delete box.dataset.jogador;
  jogo.box = null;
  atualizarSobrepor();
}

Object.assign(ICONES, {
  mira: '<circle cx="12" cy="12" r="7"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><circle class="d" cx="12" cy="12" r="1.6"/>',
  teclado: '<rect class="d" x="2.5" y="6" width="19" height="12" rx="2.5"/><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8"/>',
});

document.addEventListener('visibilitychange', () => { if (document.hidden && jogo.box) jogo.h?.blur(); });
