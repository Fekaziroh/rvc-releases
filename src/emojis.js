'use strict';
// Seletor de emojis: categorias, recentes, e sempre dentro da janela. Usado na conversa e na bio.

const EMOJI_CATS = [
  ['😀', 'Rostos', '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾'],
  ['👍', 'Gestos', '👋 🤚 🖐️ ✋ 🖖 🫱 🫲 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦵 🦶 👂 👃 🧠 👀 👁️ 👅 👄 🫦 🙋 🙆 🙅 🤷 🤦 🙇 💁 🧏 🕺 💃 🏃 🚶 🧍 🧎'],
  ['❤️', 'Corações e símbolos', '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 ❤️‍🩹 💕 💞 💓 💗 💖 💘 💝 💟 💯 💢 💥 💫 💦 💨 🕳️ 💬 💭 💤 ✨ 🔥 ⭐ 🌟 ⚡ ✅ ☑️ ✔️ ❌ ❎ ⚠️ ❓ ❔ ❗ ‼️ ⁉️ 🚫 ⛔ 🔞 ♻️ 🆗 🆒 🆕 🆙 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🎵 🎶 ➕ ➖ ✖️ ➗ 💲 ©️ ®️ ™️'],
  ['🐶', 'Animais e natureza', '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐜 🕷️ 🐢 🐍 🦎 🐙 🦑 🦀 🐟 🐠 🐬 🐳 🦈 🐊 🐅 🐆 🦓 🦍 🐘 🦒 🐐 🐑 🦙 🐕 🐈 🐓 🦃 🦚 🦜 🐇 🐿️ 🦔 🐾 🌵 🎄 🌲 🌳 🌴 🌱 🌿 🍀 🍁 🍂 🍄 🌷 🌹 🌺 🌸 🌼 🌻 🌞 🌝 🌚 🌙 🌎 🪐 ⭐ ☀️ ⛅ ☁️ 🌧️ ⛈️ 🌩️ ❄️ ☃️ 🌈 🌊'],
  ['🍕', 'Comida', '🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥔 🥕 🌽 🌶️ 🥒 🥦 🧄 🧅 🍞 🥐 🥖 🧀 🥚 🍳 🥓 🥩 🍗 🍖 🌭 🍔 🍟 🍕 🥪 🌮 🌯 🥗 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤 🍙 🍚 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍮 🍯 🍿 🥤 🧃 ☕ 🍵 🍺 🍻 🥂 🍷 🥃 🍸 🍹 🧉 🍾 🧊'],
  ['🎮', 'Atividades', '⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 ⛳ 🎣 🎽 🛹 ⛸️ 🎿 🏂 🏋️ 🤸 🏆 🥇 🥈 🥉 🏅 🎖️ 🎫 🎟️ 🎪 🎭 🎨 🎬 🎤 🎧 🎼 🎹 🥁 🎷 🎺 🎸 🎻 🎲 ♟️ 🎯 🎳 🎮 🕹️ 🧩 🎰 🎉 🎊 🎈 🎁 🎀 🪅'],
  ['💻', 'Objetos e lugares', '⌚ 📱 💻 ⌨️ 🖥️ 🖱️ 🕹️ 💽 💾 💿 📀 📷 📸 📹 🎥 📞 ☎️ 📺 📻 🎙️ ⏰ ⌛ ⏳ 📡 🔋 🔌 💡 🔦 🕯️ 💸 💵 💰 💳 💎 🔧 🔨 🛠️ ⚙️ 🔫 💣 🔪 🗡️ ⚔️ 🛡️ 🔮 💊 💉 🧪 🌡️ 🧹 🧻 🚽 🛁 🔑 🗝️ 🚪 🛏️ 🛋️ 🎁 📦 ✉️ 📩 📝 📌 📎 ✂️ 🔒 🔓 🚗 🚕 🏎️ 🚓 🚑 🚒 🚚 🏍️ 🚲 🛴 ✈️ 🚀 🛸 🚁 ⛵ 🚢 🏠 🏢 🏰 🗼 🗽 🎡 🎢 🌋 🏖️ 🏝️'],
];

// tom de pele: mãos e pessoas ganham o modificador escolhido (o mesmo em todo lugar)
const TONS_PELE = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'];
const COM_TOM = new Set('👋 🤚 🖐️ ✋ 🖖 🫱 🫲 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦵 🦶 👂 👃 🙋 🙆 🙅 🤷 🤦 🙇 💁 🧏 🕺 💃 🏃 🚶 🧍 🧎 🏋️ 🤸 🏂'.split(' '));
function semTom(e) { return e.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, ''); }
function comTom(e, t = eu.tomPele) {
  if (!t || !TONS_PELE[t] || !COM_TOM.has(e)) return e;
  return e.replace(/\uFE0F/g, '') + TONS_PELE[t];
}
/** Nome do emoji, também do que já veio com tom (dos recentes). */
function nomeEmoji(e) {
  const b = semTom(e);
  return EMOJI_NOMES.get(e) || EMOJI_NOMES.get(b) || EMOJI_NOMES.get(b + '\uFE0F') || '';
}

let painelEmoji = null;
function fecharEmojis() { const p = painelEmoji; painelEmoji = null; if (p) someAnimado(p, true); }
document.addEventListener('pointerdown', (e) => { if (painelEmoji && !painelEmoji.contains(e.target) && !e.target.closest('[data-abre-emoji]')) fecharEmojis(); }, true);
// (preventDefault: sem ele, o Esc também fechava as Configurações, quando o seletor estava dentro delas)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !painelEmoji) return;
  if (e.target.classList?.contains('emoji-busca') && e.target.value) return; // primeiro limpa a busca
  e.preventDefault(); e.stopPropagation(); fecharEmojis();
}, true);

/** Abre o seletor ao lado do botão; cada emoji escolhido vai para o campo, onde o cursor está.
 *  op.srv: servidor dos emojis personalizados (só na caixa de mensagem). */
function abrirEmojis(botao, campo, op = {}) {
  if (painelEmoji) { const era = painelEmoji._botao === botao; fecharEmojis(); if (era) return; }
  botao.dataset.abreEmoji = '1';
  const p = el('div', 'painel-emoji');
  p._botao = botao;
  const abas = el('div', 'emoji-abas');
  const grade = el('div', 'emoji-grade');
  const titulo = el('div', 'emoji-titulo');
  const busca = el('input', 'emoji-busca'); busca.type = 'search'; busca.placeholder = 'Buscar emoji'; busca.setAttribute('aria-label', 'Buscar emoji');
  const recentes = () => (Array.isArray(eu.emojisRecentes) ? eu.emojisRecentes : []).slice(0, 24);
  const srv = op.srv || null;
  const cats = [['🕘', 'Recentes', null], ...(srv ? [['✨', 'Servidor', 'srv']] : []), ...EMOJI_CATS];
  let redesenhar = () => {};
  const botoes = (itens, vazio) => grade.replaceChildren(...(itens.length ? itens.map((base) => {
    const e = comTom(base);
    const b = el('button', 'emoji-b', e); b.type = 'button';
    b.title = nomeEmoji(e).split(' ').slice(0, 2).join(' ');
    b.onclick = () => { if (b._segurou) { b._segurou = false; return; } escolher(e); };
    if (COM_TOM.has(base)) { b.classList.add('tem-tom'); segurarParaTom(b, base); }
    return b;
  }) : [el('span', 'emoji-vazio', vazio)]));
  // segurar o clique num emoji com tom abre os seis tons em cima dele; o escolhido vale para todos até trocar de novo
  let bandeja = null;
  const fecharBandeja = () => { const t = bandeja; bandeja = null; if (t) someAnimado(t, true); };
  const segurarParaTom = (b, base) => {
    let tmr = 0;
    const solta = () => clearTimeout(tmr);
    b.onpointerdown = (ev) => {
      if (ev.button !== 0) return;
      clearTimeout(tmr); b._segurou = false;
      tmr = setTimeout(() => { b._segurou = true; abrirBandeja(b, base); }, 380);
    };
    b.onpointerup = b.onpointerleave = b.onpointercancel = solta;
    b.oncontextmenu = (ev) => { ev.preventDefault(); abrirBandeja(b, base); };
  };
  const abrirBandeja = (b, base) => {
    fecharBandeja();
    const t = el('div', 'emoji-bandeja'); t.setAttribute('role', 'listbox'); t.setAttribute('aria-label', 'Tom de pele');
    TONS_PELE.forEach((_, k) => {
      const o = el('button', 'emoji-b' + (k === (eu.tomPele || 0) ? ' sel' : ''), comTom(base, k) || base); o.type = 'button';
      if (!k) o.textContent = base;
      o.onclick = (ev) => {
        ev.stopPropagation();
        eu.tomPele = k; salvarEmBreve(); pintarTom();
        fecharBandeja(); escolher(comTom(base, k)); redesenhar();
      };
      t.append(o);
    });
    p.append(t); bandeja = t;
    // em cima do emoji segurado, sem sair do painel
    const rp = p.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const w = t.offsetWidth, x = Math.max(6, Math.min(rp.width - w - 6, rb.left - rp.left + rb.width / 2 - w / 2));
    t.style.left = x + 'px'; t.style.top = Math.max(6, rb.top - rp.top - t.offsetHeight - 6) + 'px';
    t.style.transformOrigin = `${rb.left - rp.left + rb.width / 2 - x}px 100%`;
    som('abrir');
    UI.animar(t, [{ opacity: 0, transform: 'translateY(6px) scale(.6)' }, { opacity: 1, transform: 'translateY(-1px) scale(1.04)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 260, easing: UI.SUAVE });
    [...t.children].forEach((o, i) => UI.animar(o, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 30 + i * 25, easing: UI.MOLA, fill: 'backwards' }));
  };
  p.addEventListener('pointerdown', (ev) => { if (bandeja && !bandeja.contains(ev.target)) fecharBandeja(); });
  grade.addEventListener('scroll', fecharBandeja, { passive: true });
  const mostrar = (i) => {
    fecharBandeja();
    redesenhar = () => mostrar(i);
    const [, nome, lista] = cats[i];
    busca.value = '';
    titulo.textContent = nome;
    if (lista === 'srv') {
      const l = itensEmojiSrv(srv, escolher, () => mostrar(i));
      grade.replaceChildren(...(l.length ? l : [el('span', 'emoji-vazio', 'Nenhum emoji')]));
      p._redesenharSrv = () => { if (titulo.textContent === nome) mostrar(i); };
    } else botoes(lista ? lista.split(' ') : recentes(), 'Nenhum recente');
    grade.scrollTop = 0;
    for (const [j, a] of [...abas.children].entries()) a.classList.toggle('sel', j === i);
  };
  // busca: cada palavra digitada tem que aparecer no nome (sem acento; "cora" acha coração)
  busca.oninput = () => {
    const termos = semAcento(busca.value).split(/\s+/).filter(Boolean);
    if (!termos.length) { mostrar(1); return; }
    redesenhar = () => busca.oninput();
    const achados = [];
    for (const [, , lista] of EMOJI_CATS) for (const e of lista.split(' ')) {
      const nome = semAcento(EMOJI_NOMES.get(e) || '');
      if (termos.every((t) => nome.split(' ').some((p) => p.startsWith(t))) && !achados.includes(e)) achados.push(e);
    }
    titulo.textContent = 'Resultados';
    for (const a of abas.children) a.classList.remove('sel');
    botoes(achados, 'Nenhum emoji');
    // emojis do servidor com o nome procurado vêm primeiro
    if (srv) {
      const meus = itensEmojiSrv(srv, escolher, () => {}).filter((b) => b.classList.contains('emoji-b-srv') && termos.every((t) => b.title.includes(t)));
      if (meus.length) { grade.querySelector('.emoji-vazio')?.remove(); grade.prepend(...meus); }
    }
    grade.scrollTop = 0;
  };
  busca.onkeydown = (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); grade.querySelector('.emoji-b')?.click(); }
    if (ev.key === 'Escape' && busca.value) { ev.stopPropagation(); busca.value = ''; busca.oninput(); }
  };
  const escolher = (e) => {
    const i = campo.selectionStart ?? campo.value.length;
    campo.setRangeText(e, i, campo.selectionEnd ?? i, 'end');
    campo.focus();
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    if (campo.tagName === 'INPUT') campo.dispatchEvent(new Event('change', { bubbles: true }));
    if (e.startsWith(':')) return; // emoji do servidor não entra nos recentes
    eu.emojisRecentes = [e, ...recentes().filter((x) => semTom(x) !== semTom(e))].slice(0, 24);
    salvarEmBreve();
  };
  cats.forEach(([ic, nome], i) => {
    const a = el('button', 'emoji-aba', ic); a.type = 'button'; a.title = nome;
    a.onclick = () => mostrar(i);
    abas.append(a);
  });
  // tom de pele: a mãozinha ao lado da busca abre os seis tons
  const topo = el('div', 'emoji-topo');
  const tom = el('button', 'emoji-tom'); tom.type = 'button'; tom.dataset.dica = 'Tom de pele'; tom.setAttribute('aria-label', 'Tom de pele');
  const tons = el('div', 'emoji-tons oculto');
  const pintarTom = () => { tom.textContent = comTom('✋'); };
  TONS_PELE.forEach((_, t) => {
    const b = el('button', 'emoji-b', t ? '✋' + TONS_PELE[t] : '✋'); b.type = 'button';
    b.onclick = () => { eu.tomPele = t; salvarEmBreve(); pintarTom(); tons.classList.add('oculto'); tom.classList.remove('oculto'); redesenhar(); busca.focus({ preventScroll: true }); };
    tons.append(b);
  });
  tom.onclick = () => { for (const [t, b] of [...tons.children].entries()) b.classList.toggle('sel', t === (eu.tomPele || 0)); tons.classList.remove('oculto'); tom.classList.add('oculto'); };
  pintarTom();
  topo.append(busca, tom, tons);
  p.append(topo, abas, titulo, grade);
  // dentro de uma janela (Configurações) o painel tem que ir junto, senão fica escondido atrás dela
  (botao.closest('dialog') || document.body).append(p);
  painelEmoji = p;
  mostrar(recentes().length >= 8 ? 0 : 1); // com poucos recentes, a aba deles ficava quase vazia
  // em cima do botão, sem sair da janela
  const r = botao.getBoundingClientRect();
  const w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 10)) + 'px';
  p.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px';
  UI.animar(p, [{ opacity: 0, transform: 'translateY(6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: UI.SUAVE });
  setTimeout(() => busca.focus({ preventScroll: true }), 30);
}
