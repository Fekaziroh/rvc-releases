'use strict';
// Busca de mensagens: numa conversa (lupa no cabeçalho) e em todas (Ctrl+K e a lupa da barra).
// Procura no que está na tela e no histórico guardado (os arquivos "-arq"), sem mexer na conversa aberta.

const BUSCA_MAX = 60; // resultados por busca

/** Texto em que a busca procura: a mensagem, o nome do arquivo e a enquete/evento. */
function textoBuscavel(m) {
  return [m.txt, m.anexo?.original, m.enq?.perg, ...(m.enq?.ops || []), m.ev?.titulo].filter(Boolean).join(' ');
}

/** Procura os termos (todos têm que aparecer, sem acento) nas conversas dadas. Mais recentes primeiro. */
async function buscarMensagens(ids, q, cancelada, cache = null) {
  const termos = semAcento(q).split(/\s+/).filter(Boolean);
  if (!termos.length) return [];
  const bate = (m) => { const t = semAcento(textoBuscavel(m)); return t && termos.every((x) => t.includes(x)); };
  const achados = [];
  for (const id of ids) {
    if (cancelada()) return [];
    const c = await carregarConv(id);
    for (const m of c.msgs) if (!m.apagada && bate(m)) achados.push({ conv: id, m });
    // histórico guardado: lido à parte (não entra na conversa aberta)
    for (let n = (c.arq || 0) - (c.arqLidos || 0); n >= 1 && achados.length < BUSCA_MAX * 2; n--) {
      if (cancelada()) return [];
      try {
        // cada letra digitada refazia a leitura de todos os arquivos: com o cache, cada um é lido uma vez por busca aberta
        const k = id + '-arq' + n;
        let l = cache?.get(k);
        if (!l) {
          const d = JSON.parse((await invoke('conversa_ler', { conv: k })) || '{}');
          l = (Array.isArray(d.msgs) ? d.msgs : []).map(msgValida).filter(Boolean);
          if (cache && cache.size < 400) cache.set(k, l);
        }
        for (const m of l) if (!c.ocultas.has(m.id) && m.ts > c.limpoAte && bate(m)) achados.push({ conv: id, m, arq: true });
      } catch (e) { registrar('aviso', 'buscar no histórico: ' + e); }
    }
  }
  return achados.sort((a, b) => b.m.ts - a.m.ts).slice(0, BUSCA_MAX);
}

/** Trecho da mensagem em volta do que bateu, com os termos marcados (sempre com textContent). */
function trechoBusca(txt, q) {
  const termos = semAcento(q).split(/\s+/).filter(Boolean);
  const chars = [...String(txt).replace(/\s+/g, ' ')];
  // cada caractere sem acento continua no mesmo lugar (o que vira mais de um caractere só não é marcado)
  const norm = chars.map((ch) => { const s = semAcento(ch); return s.length === 1 ? s : '\u0000'; }).join('');
  const marca = new Array(chars.length).fill(false);
  let primeiro = chars.length;
  for (const t of termos) for (let i = norm.indexOf(t); i >= 0; i = norm.indexOf(t, i + 1)) { for (let k = i; k < i + t.length; k++) marca[k] = true; primeiro = Math.min(primeiro, i); }
  const ini = Math.max(0, Math.min(primeiro, chars.length) - 30), fim = Math.min(chars.length, ini + 120);
  const frag = el('span', 'busca-trecho');
  if (ini > 0) frag.append('…');
  let i = ini;
  while (i < fim) {
    let j = i; while (j < fim && marca[j] === marca[i]) j++;
    const pedaco = chars.slice(i, j).join('');
    frag.append(marca[i] ? el('mark', '', pedaco) : pedaco);
    i = j;
  }
  if (fim < chars.length) frag.append('…');
  return frag;
}

/** Nome do lugar de uma conversa (sala, pessoa ou grupo). */
function nomeDaConv(id) {
  if (id.startsWith('s:')) return nomeSala(id.slice(2));
  const k = id.startsWith('p:') ? id.slice(2) : id;
  return eu.dms[k]?.nome || st.presenca.get(k)?.nome || eu.conhecidos[k]?.nome || 'Conversa';
}

/** Conversas de texto onde a busca geral procura: os canais do grupo e as conversas privadas. */
function convsDaBusca() {
  const ids = salasVisiveis().map((s) => convSala(s.id));
  for (const [k] of Object.entries(eu.dms).sort((a, b) => b[1].ts - a[1].ts)) ids.push(convDm(k));
  return [...new Set(ids)];
}

/** Abre a conversa do resultado e vai até a mensagem (carregando o histórico antigo se precisar). */
async function irParaResultado(r) {
  const id = r.conv;
  if (id.startsWith('s:')) await abrirChatSala({ id: id.slice(2), nome: nomeSala(id.slice(2)) });
  else await abrirDm(id.startsWith('p:') ? id.slice(2) : id);
  const box = convDaSala() === id && !st.dm && !st.verSala ? $('conversa-sala') : $('conversa-dm');
  const c = conv(id);
  for (let i = 0; i < 40 && !c.msgs.some((m) => m.id === r.m.id); i++) if (!(await carregarHistorico(c))) break;
  const pos = c.msgs.findIndex((m) => m.id === r.m.id);
  if (pos < 0) { aviso('Essa mensagem não está mais no histórico.'); return; }
  // a lista mostra só as últimas: abre o bastante para a mensagem aparecer
  box._limite = Math.max(box._limite || 0, c.msgs.length - pos + 20);
  desenharPainel(box, id);
  requestAnimationFrame(() => irParaMsg(box, r.m.id));
}

/** Uma linha de resultado (foto, nome, onde, quando e o trecho). */
function itemResultado(r, q, mostrarOnde) {
  const li = el('li', 'busca-item busca-msg');
  const p = st.presenca.get(r.m.de) || eu.conhecidos[r.m.de] || {};
  li.append(avatar({ ...p, id: r.m.de, nome: r.m.nome, cor: r.m.cor, eu: r.m.de === eu.id }, 'p'));
  const txt = el('div', 'busca-txt');
  const linha = el('div', 'busca-linha');
  linha.append(el('b', '', r.m.de === eu.id ? 'Você' : r.m.nome));
  if (mostrarOnde) linha.append(el('span', 'busca-onde', nomeDaConv(r.conv)));
  linha.append(el('small', '', new Date(r.m.ts).toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: '2-digit' })));
  txt.append(linha, trechoBusca(textoBuscavel(r.m), q));
  li.append(txt);
  return li;
}

/** Busca dentro de uma conversa: o painel desce do cabeçalho. */
function abrirBuscaConversa(id, ancora) {
  // a anterior fecha direito (antes ficava a escuta do clique fora e a busca pendente)
  const velha = document.querySelector('.busca-conv');
  if (velha?._fechar) velha._fechar(); else velha?.remove();
  const p = el('div', 'busca-conv');
  const inp = el('input'); inp.type = 'search'; inp.placeholder = `Buscar em ${nomeDaConv(id)}`; inp.setAttribute('aria-label', inp.placeholder); inp.spellcheck = false;
  const ul = el('ul', 'busca-lista');
  p.append(inp, ul);
  document.body.append(p);
  const r = ancora.getBoundingClientRect();
  const w = Math.min(420, innerWidth - 24);
  p.style.width = w + 'px';
  p.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w)) + 'px';
  p.style.top = r.bottom + 8 + 'px';
  let vez = 0, t = null;
  const cacheArq = new Map();
  const fechar = () => {
    if (p._fechado) return;
    p._fechado = true; clearTimeout(t); vez++; clearInterval(vigia);
    p.classList.add('saindo'); setTimeout(() => p.remove(), 160); document.removeEventListener('pointerdown', fora, true);
  };
  p._fechar = fechar;
  // trocou de conversa pelo teclado (Alt+↑/↓, Ctrl+número): a busca era da anterior, fecha
  const convAgora = () => (ancora.id === 'btn-sala-buscar' ? convDaSala() : convVisivel());
  const vigia = setInterval(() => { if (!ancora.isConnected || !ancora.offsetParent || convAgora() !== id) fechar(); }, 500);
  const fora = (e) => { if (!p.contains(e.target) && e.target !== ancora && !ancora.contains(e.target)) fechar(); };
  document.addEventListener('pointerdown', fora, true);
  inp.onkeydown = (e) => {
    const itens = [...ul.querySelectorAll('.busca-item')], i = itens.findIndex((x) => x.classList.contains('sel'));
    if (e.key === 'Escape') { e.stopPropagation(); fechar(); }
    else if (e.key === 'Enter') (itens[i] || itens[0])?.click();
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && itens.length) {
      e.preventDefault();
      const n = (i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + itens.length) % itens.length;
      itens.forEach((x, j) => x.classList.toggle('sel', j === n));
      itens[n].scrollIntoView({ block: 'nearest' });
    }
  };
  inp.oninput = () => {
    clearTimeout(t);
    const q = inp.value.trim(), minha = ++vez;
    if (q.length < 2) { ul.replaceChildren(); return; }
    t = setTimeout(async () => {
      const res = await buscarMensagens([id], q, () => minha !== vez, cacheArq);
      if (minha !== vez) return;
      ul.replaceChildren(...res.map((x) => { const li = itemResultado(x, q, false); li.onclick = () => { fechar(); irParaResultado(x); }; return li; }));
      if (!res.length) { const li = el('li', 'busca-nada'); li.append(estadoVazio('lupa', 'Nada encontrado', 'pequeno')); ul.append(li); }
    }, 180);
  };
  inp.focus();
}
