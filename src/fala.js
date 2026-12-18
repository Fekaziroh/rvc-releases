'use strict';
// Apertar para falar: a tecla é vigiada pelo Rust no Windows todo (funciona com o jogo em foco).

// KeyboardEvent.code -> código de tecla do Windows (VK)
const VK = {
  Space: 0x20, Tab: 0x09, CapsLock: 0x14, Backquote: 0xc0, Minus: 0xbd, Equal: 0xbb, BracketLeft: 0xdb, BracketRight: 0xdd,
  Backslash: 0xdc, Semicolon: 0xba, Quote: 0xde, Comma: 0xbc, Period: 0xbe, Slash: 0xbf, IntlBackslash: 0xe2,
  ShiftLeft: 0xa0, ShiftRight: 0xa1, ControlLeft: 0xa2, ControlRight: 0xa3, AltLeft: 0xa4, AltRight: 0xa5,
  Insert: 0x2d, Delete: 0x2e, Home: 0x24, End: 0x23, PageUp: 0x21, PageDown: 0x22,
  ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28, NumpadAdd: 0x6b, NumpadSubtract: 0x6d,
  NumpadMultiply: 0x6a, NumpadDivide: 0x6f, NumpadDecimal: 0x6e, Pause: 0x13, ScrollLock: 0x91,
};
function vkDe(e) {
  const c = e.code;
  if (/^Key[A-Z]$/.test(c)) return c.charCodeAt(3);
  if (/^Digit\d$/.test(c)) return 0x30 + +c[5];
  if (/^Numpad\d$/.test(c)) return 0x60 + +c[6];
  if (/^F([1-9]|1\d|2[0-4])$/.test(c)) return 0x6f + +c.slice(1);
  return VK[c] || 0;
}
function nomeTecla(e) {
  const c = e.code;
  if (/^Key[A-Z]$/.test(c)) return c[3];
  if (/^Digit\d$/.test(c)) return c[5];
  if (/^Numpad\d$/.test(c)) return 'Num ' + c[6];
  const nomes = { Space: 'Espaço', CapsLock: 'Caps Lock', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dir.', AltLeft: 'Alt', AltRight: 'Alt Gr', Backquote: "'", Tab: 'Tab' };
  return nomes[c] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
}
const BOTOES_MOUSE = { 1: [0x04, 'Botão do meio'], 3: [0x05, 'Mouse 4'], 4: [0x06, 'Mouse 5'] };

function pttValido(p) {
  const vk = Number(p?.vk) | 0;
  return vk > 0 && vk < 0xff ? { vk, nome: texto(p.nome, 16) || '?' } : { vk: 0x56, nome: 'V' };
}

const usandoTecla = () => eu.fala === 'tecla';

// A tecla de falar e os atalhos globais só são vigiados com o microfone aberto ou numa chamada: fora disso o app
// lia o teclado 100 vezes por segundo o dia todo, para nada (fora da chamada eles não fazem nada).
let teclasEnviadas = { ptt: null, atalhos: null }, atalhosPausados = false;
function sincronizarTeclas() {
  const vk = usandoTecla() && (st.sala || st.micGraph) ? eu.ptt.vk : 0;
  if (vk !== teclasEnviadas.ptt) { teclasEnviadas.ptt = vk; invoke('definir_ptt', { vk }).catch(() => { teclasEnviadas.ptt = null; }); }
  const lista = ATALHOS_GLOBAIS.map(([k]) => { const a = st.sala && !atalhosPausados && atalhoGlobalValido(eu.atalhos?.[k]); return a ? a.vk | (a.mods << 8) : 0; });
  const ch = lista.join();
  if (ch !== teclasEnviadas.atalhos) { teclasEnviadas.atalhos = ch; invoke('definir_atalhos', { lista }).catch(() => { teclasEnviadas.atalhos = null; }); }
}
function aplicarFala() {
  sincronizarTeclas();
  if (!usandoTecla()) st.ptt = false;
  // nas Configurações e na configuração inicial
  for (const seg of ['seg-fala', 'bv-fala']) for (const b of $(seg).children) b.classList.toggle('sel', b.dataset.fala === eu.fala);
  for (const l of ['linha-tecla', 'bv-linha-tecla']) $(l).classList.toggle('oculto', !usandoTecla());
  $('campo-sens').classList.toggle('oculto', usandoTecla());
  for (const c of ['tecla-ptt', 'bv-tecla-ptt']) $(c).textContent = eu.ptt.nome;
  renderEu();
}

/** Gravando uma tecla: se a janela fechar (ou o botão sumir) sem apertar nada, cancela. Antes a tecla de falar ficava
 *  desligada e a próxima tecla digitada no chat virava a de falar. Devolve o que desfaz a vigia. */
function vigiarGravacao(b, cancelar) {
  const dlg = b.closest('dialog, #boas-vindas'), fechou = () => { if (b._gravando) cancelar(); };
  dlg?.addEventListener('close', fechou);
  const t = setInterval(() => { if (!b.isConnected || !b.offsetParent) fechou(); }, 500);
  return () => { dlg?.removeEventListener('close', fechou); clearInterval(t); };
}
/** Espera a próxima tecla (ou botão lateral do mouse) para virar a tecla de falar. Esc cancela. */
function gravarTecla(b = $('btn-tecla-ptt'), t = $('tecla-ptt')) {
  if (b._gravando) return;
  b._gravando = true;
  invoke('definir_ptt', { vk: 0 }).catch(() => {});
  aplicarAtalhosGlobais(true); // enquanto grava, os atalhos globais não disparam
  t.textContent = '…'; b.textContent = 'Aperte a tecla';
  const fim = (vk, nome) => {
    removeEventListener('keydown', tecla, true); removeEventListener('mousedown', mouse, true); parar();
    b._gravando = false; b.textContent = 'Trocar';
    if (vk) {
      eu.ptt = { vk, nome };
      // a mesma tecla num atalho global: cada vez que falasse, também mutava/desmutava. Fica só a de falar
      for (const [k, a] of Object.entries(eu.atalhos || {})) if (a?.vk === vk && !(a.mods & 7)) delete eu.atalhos[k];
      salvarEmBreve();
    }
    aplicarFala(); aplicarAtalhosGlobais(); renderAtalhos();
  };
  const tecla = (e) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') return fim(0); const vk = vkDe(e); if (vk) fim(vk, nomeTecla(e)); };
  const mouse = (e) => { const m = BOTOES_MOUSE[e.button]; if (m) { e.preventDefault(); fim(m[0], m[1]); } };
  setTimeout(() => { addEventListener('keydown', tecla, true); addEventListener('mousedown', mouse, true); }, 0);
  const parar = vigiarGravacao(b, () => fim(0));
}

/** Atalho de ligar/desligar o apertar para falar (vale no Windows todo). */
function atalhoValido(a) {
  const vk = Number(a?.vk) | 0, mods = Number(a?.mods) & 7;
  return vk > 0 && vk < 0xff && mods ? { vk, mods, nome: texto(a.nome, 32) || '?' } : null;
}
function aplicarAtalhoAlternar() {
  const a = atalhoValido(eu.atalhoFala);
  invoke('definir_alternar', { vk: a?.vk || 0, mods: a?.mods || 0 }).catch(() => {});
  $('tecla-alternar').textContent = a ? a.nome : 'Nenhum';
  $('btn-alternar-limpar').classList.toggle('oculto', !a);
}
function gravarAtalhoAlternar() {
  const b = $('btn-alternar'), t = $('tecla-alternar');
  if (b._gravando) return;
  b._gravando = true;
  invoke('definir_alternar', { vk: 0, mods: 0 }).catch(() => {});
  t.textContent = 'Ctrl, Alt ou Shift + tecla'; b.textContent = 'Aperte o atalho';
  const fim = (a) => { removeEventListener('keydown', tecla, true); parar(); b._gravando = false; b.textContent = 'Trocar'; if (a) { eu.atalhoFala = a; salvarEmBreve(); } aplicarAtalhoAlternar(); };
  const tecla = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return fim(null);
    if (/^(Control|Alt|Shift)/.test(e.code)) return; // espera a tecla junto com eles
    const vk = vkDe(e), mods = (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0);
    if (!vk || !mods) { t.textContent = 'Use Ctrl, Alt ou Shift junto'; return; }
    fim({ vk, mods, nome: [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', nomeTecla(e)].filter(Boolean).join(' + ') });
  };
  setTimeout(() => addEventListener('keydown', tecla, true), 0);
  const parar = vigiarGravacao(b, () => fim(null));
}

/** Atalhos globais (funcionam com o jogo em foco): o Rust só observa as teclas, não tira do jogo. A ordem é a do Rust. */
const ATALHOS_GLOBAIS = [
  ['mic', 'Mutar e desmutar', () => $('btn-mic').click()],
  ['fone', 'Silenciar áudio', () => $('btn-fone').click()],
];
// sem Ctrl, Alt ou Shift só teclas que ninguém usa para digitar: F1 a F24, botões do mouse, Pause, Scroll Lock e o teclado numérico
const teclaSozinhaOk = (vk) => (vk >= 0x70 && vk <= 0x87) || (vk >= 0x04 && vk <= 0x06) || vk === 0x13 || vk === 0x91 || (vk >= 0x60 && vk <= 0x6f);
function atalhoGlobalValido(a) {
  const vk = Number(a?.vk) | 0, mods = Number(a?.mods) & 7;
  return vk > 0 && vk < 0xff && (mods || teclaSozinhaOk(vk)) ? { vk, mods, nome: texto(a.nome, 40) || '?' } : null;
}
function aplicarAtalhosGlobais(pausar = false) {
  atalhosPausados = pausar;
  sincronizarTeclas();
}
function renderAtalhos() {
  const box = $('lista-atalhos');
  if (!box) return;
  box.replaceChildren(...ATALHOS_GLOBAIS.map(([k, rotulo]) => {
    const a = atalhoGlobalValido(eu.atalhos?.[k]);
    const linha = el('div', 'opcao-linha'), botoes = el('span', 'linha-botoes'); botoes.style.alignItems = 'center';
    const t = el('span', 'tecla', a ? a.nome : 'Nenhum');
    const trocar = el('button', 'btn pequeno', 'Trocar'); trocar.type = 'button';
    trocar.onclick = () => gravarAtalhoGlobal(k, trocar, t);
    botoes.append(t, trocar);
    if (a) { const tirar = el('button', 'btn pequeno', 'Tirar'); tirar.type = 'button'; tirar.onclick = () => { delete eu.atalhos[k]; salvarEmBreve(); aplicarAtalhosGlobais(); renderAtalhos(); }; botoes.append(tirar); }
    linha.append(el('span', '', rotulo), botoes);
    return linha;
  }));
}
/** Espera o atalho: Ctrl/Alt/Shift + tecla, uma tecla F, um botão do mouse (meio, 4, 5)... Esc cancela. */
function gravarAtalhoGlobal(k, b, t) {
  if (b._gravando) return;
  b._gravando = true;
  aplicarAtalhosGlobais(true); // enquanto grava, os atalhos não disparam
  t.textContent = 'Aperte o atalho'; b.textContent = '…';
  const fim = (a) => {
    removeEventListener('keydown', tecla, true); removeEventListener('mousedown', mouse, true); parar();
    b._gravando = false;
    if (a) {
      if (!eu.atalhos || typeof eu.atalhos !== 'object') eu.atalhos = {};
      // o mesmo atalho em duas ações: fica só na nova
      for (const [x, v] of Object.entries(eu.atalhos)) if (x !== k && v?.vk === a.vk && (v.mods & 7) === a.mods) delete eu.atalhos[x];
      eu.atalhos[k] = a; salvarEmBreve();
    }
    aplicarAtalhosGlobais(); renderAtalhos();
  };
  const tecla = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return fim(null);
    if (/^(Control|Alt|Shift|Meta)/.test(e.code)) return; // espera a tecla junto com eles
    const vk = vkDe(e), mods = (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0);
    if (!vk) return;
    if (!mods && !teclaSozinhaOk(vk)) { t.textContent = 'Use Ctrl, Alt ou Shift junto'; return; }
    if (!mods && vk === eu.ptt?.vk) { t.textContent = 'Já é a tecla de falar'; return; }
    fim({ vk, mods, nome: [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', nomeTecla(e)].filter(Boolean).join(' + ') });
  };
  const mouse = (e) => {
    const m = BOTOES_MOUSE[e.button];
    if (!m) return;
    e.preventDefault(); e.stopPropagation();
    const mods = (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0);
    if (!mods && m[0] === eu.ptt?.vk) { t.textContent = 'Já é a tecla de falar'; return; }
    fim({ vk: m[0], mods, nome: [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', m[1]].filter(Boolean).join(' + ') });
  };
  setTimeout(() => { addEventListener('keydown', tecla, true); addEventListener('mousedown', mouse, true); }, 0);
  const parar = vigiarGravacao(b, () => fim(null));
}
/** O atalho global da ação já cobre o Ctrl+Shift+M/D de dentro do app? (Se cobrir, o de dentro não age: seria duas vezes.) */
function atalhoGlobalDe(k) { return atalhoGlobalValido(eu.atalhos?.[k]); }

function ligarFala() {
  listen('atalho', (e) => {
    const acao = ATALHOS_GLOBAIS[Number(e.payload)];
    if (!acao || !st.sala) return; // fora da chamada não faz nada (não liga o microfone sozinho)
    acao[2]();
  });
  aplicarAtalhosGlobais();
  renderAtalhos();
  $('btn-alternar').onclick = gravarAtalhoAlternar;
  $('btn-alternar-limpar').onclick = () => { eu.atalhoFala = null; salvarEmBreve(); aplicarAtalhoAlternar(); };
  listen('ptt-alternar', () => {
    eu.fala = usandoTecla() ? 'voz' : 'tecla';
    salvarEmBreve(); aplicarFala();
    som(usandoTecla() ? 'pttOn' : 'pttOff');
    aviso(usandoTecla() ? `Apertar para falar (${eu.ptt.nome})` : 'Detecção automática');
  });
  aplicarAtalhoAlternar();
  for (const seg of ['seg-fala', 'bv-fala']) for (const b of $(seg).children) b.onclick = () => { eu.fala = b.dataset.fala; salvarEmBreve(); aplicarFala(); };
  $('btn-tecla-ptt').onclick = () => gravarTecla();
  $('bv-btn-tecla').onclick = () => gravarTecla($('bv-btn-tecla'), $('bv-tecla-ptt'));
  listen('ptt', (e) => {
    st.ptt = !!e.payload;
    // estalinho ao apertar e ao soltar: dá para saber sem olhar a tela
    if (st.sala && !st.mudo) som(st.ptt ? 'pttOn' : 'pttOff');
  });
  aplicarFala();
}
