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

function aplicarFala() {
  invoke('definir_ptt', { vk: usandoTecla() ? eu.ptt.vk : 0 }).catch(() => {});
  if (!usandoTecla()) st.ptt = false;
  // nas Configurações e na configuração inicial
  for (const seg of ['seg-fala', 'bv-fala']) for (const b of $(seg).children) b.classList.toggle('sel', b.dataset.fala === eu.fala);
  for (const l of ['linha-tecla', 'bv-linha-tecla']) $(l).classList.toggle('oculto', !usandoTecla());
  $('campo-sens').classList.toggle('oculto', usandoTecla());
  for (const c of ['tecla-ptt', 'bv-tecla-ptt']) $(c).textContent = eu.ptt.nome;
  renderEu();
}

/** Espera a próxima tecla (ou botão lateral do mouse) para virar a tecla de falar. Esc cancela. */
function gravarTecla(b = $('btn-tecla-ptt'), t = $('tecla-ptt')) {
  if (b._gravando) return;
  b._gravando = true;
  invoke('definir_ptt', { vk: 0 }).catch(() => {});
  t.textContent = '…'; b.textContent = 'Aperte a tecla';
  const fim = (vk, nome) => {
    removeEventListener('keydown', tecla, true); removeEventListener('mousedown', mouse, true);
    b._gravando = false; b.textContent = 'Trocar';
    if (vk) { eu.ptt = { vk, nome }; salvarEmBreve(); }
    aplicarFala();
  };
  const tecla = (e) => { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') return fim(0); const vk = vkDe(e); if (vk) fim(vk, nomeTecla(e)); };
  const mouse = (e) => { const m = BOTOES_MOUSE[e.button]; if (m) { e.preventDefault(); fim(m[0], m[1]); } };
  setTimeout(() => { addEventListener('keydown', tecla, true); addEventListener('mousedown', mouse, true); }, 0);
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
  const fim = (a) => { removeEventListener('keydown', tecla, true); b._gravando = false; b.textContent = 'Trocar'; if (a) { eu.atalhoFala = a; salvarEmBreve(); } aplicarAtalhoAlternar(); };
  const tecla = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') return fim(null);
    if (/^(Control|Alt|Shift)/.test(e.code)) return; // espera a tecla junto com eles
    const vk = vkDe(e), mods = (e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0);
    if (!vk || !mods) { t.textContent = 'Use Ctrl, Alt ou Shift junto'; return; }
    fim({ vk, mods, nome: [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', nomeTecla(e)].filter(Boolean).join(' + ') });
  };
  setTimeout(() => addEventListener('keydown', tecla, true), 0);
}

function ligarFala() {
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
