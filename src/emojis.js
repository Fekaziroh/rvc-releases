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

let painelEmoji = null;
function fecharEmojis() { const p = painelEmoji; painelEmoji = null; if (p) someAnimado(p, true); }
document.addEventListener('pointerdown', (e) => { if (painelEmoji && !painelEmoji.contains(e.target) && !e.target.closest('[data-abre-emoji]')) fecharEmojis(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && painelEmoji) { e.stopPropagation(); fecharEmojis(); } }, true);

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
  const botoes = (itens, vazio) => grade.replaceChildren(...(itens.length ? itens.map((e) => {
    const b = el('button', 'emoji-b', e); b.type = 'button';
    b.title = EMOJI_NOMES.get(e)?.split(' ').slice(0, 2).join(' ') || '';
    b.onclick = () => escolher(e);
    return b;
  }) : [el('span', 'emoji-vazio', vazio)]));
  const mostrar = (i) => {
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
    eu.emojisRecentes = [e, ...recentes().filter((x) => x !== e)].slice(0, 24);
    salvarEmBreve();
  };
  cats.forEach(([ic, nome], i) => {
    const a = el('button', 'emoji-aba', ic); a.type = 'button'; a.title = nome;
    a.onclick = () => mostrar(i);
    abas.append(a);
  });
  p.append(busca, abas, titulo, grade);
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
