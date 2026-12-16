// Atividades: "Jogando" (com o tempo), "Ouvindo" (capa e tempo), coleção de jogos e insígnias.
// O Rust olha as janelas abertas e os controles de mídia do Windows (atividade.rs). A cada 5 s.

const ATV_MS = 5000, COL_MAX = 60, COL_ANUNCIO = 8, COL_MOSTRA = 4;
st.atv = { jogo: null, desde: 0, musica: null };

function jogosValidos(o) {
  const r = {};
  if (!o || typeof o !== 'object') return r;
  for (const [k, v] of Object.entries(o).slice(-COL_MAX)) {
    const nome = texto(k, 48).trim();
    if (nome && v && typeof v === 'object') r[nome] = { s: Math.max(0, Number(v.s) | 0), u: Math.max(0, Number(v.u) || 0), ...(icValido(v.ic) && { ic: v.ic }), ...(cpValido(v.cp) && { cp: v.cp }) };
  }
  return r;
}

const icValido = (x) => typeof x === 'string' && x.length < 24000 && x.startsWith('data:image/png;base64,');
const cpValido = (x) => typeof x === 'string' && x.length < 30000 && x.startsWith('data:image/jpeg;base64,'); // capa da Steam

async function lerAtividade() {
  if (eu.mostrarAtv === false) { if (st.atv.jogo || st.atv.musica) { st.atv = { jogo: null, desde: 0, musica: null }; anunciar(); render(); } return; }
  if (st.atvLendo) return; // a anterior ainda não voltou (um player travado): não empilha
  let a;
  st.atvLendo = true;
  try { a = await invoke('atividade'); } catch { return; } finally { st.atvLendo = false; }
  if (!a) return;
  const jogo = a.jogo || null, m = a.musica, musica = m?.titulo || null, agora = Date.now();
  // tempo na coleção: o que passou desde a última olhada (no máximo um pouco mais que o intervalo)
  if (st.atv.jogo && st.atv.jogo === jogo) {
    const c = eu.jogos[jogo] || (eu.jogos[jogo] = { s: 0, u: 0 });
    const antes = c.s;
    c.s += Math.round(Math.min(agora - (st.atv.ult || agora), ATV_MS * 1.5) / 1000); c.u = agora;
    if (Math.floor(c.s / 60) !== Math.floor(antes / 60)) salvarEmBreve(); // grava o tempo uma vez por minuto, não a cada leitura
  }
  const mudou = jogo !== st.atv.jogo || musica !== st.atv.musica || m?.artista !== st.atv.mus?.artista;
  const capa = !m?.capa ? null : !mudou && st.atv.mus?.capa ? st.atv.mus.capa : { id: agora.toString(36), img: m.capa };
  const mus = m && { artista: m.artista, app: m.app, ini: agora - m.pos * 1000, dur: m.dur, capa };
  st.atv = { jogo, musica, mus, desde: jogo && jogo === st.atv.jogo ? st.atv.desde : jogo ? agora : 0, ult: agora };
  if (jogo && !eu.jogos[jogo]) { eu.jogos[jogo] = { s: 0, u: agora }; podarColecao(); salvarEmBreve(); }
  if (jogo && icValido(a.jogo_ic) && eu.jogos[jogo].ic !== a.jogo_ic) { eu.jogos[jogo].ic = a.jogo_ic; salvarEmBreve(); if (!mudou) render(); }
  if (jogo && cpValido(a.jogo_capa) && eu.jogos[jogo].cp !== a.jogo_capa) { eu.jogos[jogo].cp = a.jogo_capa; salvarEmBreve(); if (!mudou) render(); }
  if (mudou) { anunciar(); render(); }
}
function podarColecao() {
  const l = Object.entries(eu.jogos);
  // os fixos ficam mesmo sem jogar faz tempo
  if (l.length > COL_MAX) eu.jogos = Object.fromEntries(l.sort((a, b) => (eu.jogosFixos.includes(b[0]) - eu.jogosFixos.includes(a[0])) || b[1].u - a[1].u).slice(0, COL_MAX));
}
/** A minha coleção como aparece no cartão: os fixos primeiro, depois os mais recentes; os tirados não aparecem. */
function minhaColecao(n = COL_MOSTRA) {
  const oc = new Set(eu.jogosOcultos || []), fixos = (eu.jogosFixos || []).filter((x) => eu.jogos[x] && !oc.has(x));
  const resto = Object.entries(eu.jogos).filter(([k]) => !oc.has(k) && !fixos.includes(k)).sort((a, b) => b[1].u - a[1].u).map(([k]) => k);
  return [...fixos, ...resto].slice(0, n).map((k) => [k, Math.round(eu.jogos[k].s / 360) / 10]);
}
const totalJogos = () => Object.keys(eu.jogos).filter((k) => !(eu.jogosOcultos || []).includes(k)).length;
function fixarJogo(nome) {
  const f = eu.jogosFixos ||= [];
  if (f.includes(nome)) f.splice(f.indexOf(nome), 1);
  else { if (f.length >= COL_MOSTRA) f.shift(); f.push(nome); }
  mudouColecao();
}
function tirarJogo(nome, tirar = true) {
  const o = eu.jogosOcultos ||= [];
  if (tirar) { if (!o.includes(nome)) o.push(nome); eu.jogosFixos = (eu.jogosFixos || []).filter((x) => x !== nome); } else o.splice(o.indexOf(nome), 1);
  mudouColecao();
}
function mudouColecao() {
  salvarEmBreve(); anunciar(); render();
  if (typeof renderColecaoCfg === 'function') renderColecaoCfg();
  const cp = $('cartao-perfil');
  if (cp?.isConnected && (cp._pessoa?.eu || cp._pessoa?.id === eu.id)) abrirCartaoPerfil(cp._pessoa, cp._ancora, true);
}
/** Configurações > Perfil: todos os jogos que já apareceram, com fixar e tirar. */
function renderColecaoCfg() {
  const box = $('cfg-jogos');
  if (!box) return;
  const nomes = Object.entries(eu.jogos).sort((a, b) => (eu.jogosFixos.includes(b[0]) - eu.jogosFixos.includes(a[0])) || b[1].u - a[1].u);
  $('linha-cfg-jogos').classList.toggle('oculto', !nomes.length);
  const chave = nomes.map(([n, v]) => n + (eu.jogosFixos.includes(n) ? '*' : '') + (eu.jogosOcultos.includes(n) ? '-' : '') + Math.round(v.s / 360) + (v.ic || v.cp ? 'i' : '')).join('|');
  if (box._chave === chave) return; // a prévia do perfil chama a cada tecla
  box._chave = chave;
  box.replaceChildren();
  const a = { icones: new Map(Object.entries(eu.jogos).map(([n, v]) => [n, { ic: v.ic, cp: v.cp }])) };
  for (const [n, v] of nomes) {
    const fixo = eu.jogosFixos.includes(n), fora = eu.jogosOcultos.includes(n);
    const l = el('div', 'cfg-jogo' + (fora ? ' fora' : '') + (fixo ? ' fixo' : '')), ic = el('span', 'atv-jogo-ic' + classeJogo(a, n, true));
    ic.append(iconeJogo(a, n, true));
    const t = el('div', 'txt'); t.append(semTraduzir('b', '', n), el('small', '', horas(Math.round(v.s / 360) / 10)));
    const pin = el('button', 'gota sem-borda pin' + (fixo ? ' sel' : '')); pin.type = 'button'; pin.append(icone('fixar'));
    pin.dataset.dica = fixo ? 'Desafixar' : 'Fixar'; pin.setAttribute('aria-label', pin.dataset.dica); pin.disabled = fora;
    pin.onclick = () => fixarJogo(n);
    const x = el('button', 'gota sem-borda'); x.type = 'button'; x.append(icone(fora ? 'mais' : 'lixo'));
    x.dataset.dica = fora ? 'Mostrar de novo' : 'Tirar da coleção'; x.setAttribute('aria-label', x.dataset.dica);
    x.onclick = () => tirarJogo(n, !fora);
    l.append(ic, t, pin, x); box.append(l);
  }
}
function iniciarAtividade() {
  eu.jogos = jogosValidos(eu.jogos);
  lerAtividade();
  setInterval(() => lerAtividade(), ATV_MS); // pela variável: dá para trocar nos testes
}

/** Campos do anúncio. */
function atividadeParaAnunciar() {
  if (eu.mostrarAtv === false) return {};
  const col = minhaColecao(), nj = totalJogos();
  return {
    jg: st.atv.jogo || undefined, jgs: st.atv.jogo ? Math.round((Date.now() - st.atv.desde) / 1000) : undefined,
    ms: st.atv.musica || undefined, ...(st.atv.mus && {
      ma: st.atv.mus.artista || undefined, mp: st.atv.mus.app,
      mt: [Math.round((Date.now() - st.atv.mus.ini) / 1000), Math.round(st.atv.mus.dur)], mc: st.atv.mus.capa?.id }),
    col: col.length ? col : undefined, nj: nj > col.length ? nj : undefined,
    tst: eu.atualizar?.experimentais ? 1 : undefined,
  };
}
/** Campos lidos da presença de outra pessoa. */
function atividadeDaPresenca(d, antes) {
  const jogo = texto(d.jg, 48).trim() || null, seg = Number(d.jgs);
  const col = Array.isArray(d.col) ? d.col.slice(0, COL_ANUNCIO).filter((x) => Array.isArray(x) && texto(x[0], 48).trim()).map((x) => [texto(x[0], 48).trim(), Math.max(0, Math.min(1e5, Number(x[1]) || 0))]) : [];
  return {
    jogo, jogoDesde: !jogo ? 0 : antes?.jogo === jogo && antes.jogoDesde ? antes.jogoDesde : Date.now() - (Number.isFinite(seg) && seg >= 0 && seg < 30 * 86400 ? seg * 1000 : 0),
    ...musicaDaPresenca(d), col, nj: Math.max(col.length, Math.min(COL_MAX, Number(d.nj) | 0)), tst: d.tst === 1,
  };
}
function musicaDaPresenca(d) {
  const musica = texto(d.ms, 80).trim() || null;
  if (!musica) return { musica: null };
  const t = Array.isArray(d.mt) ? d.mt.map(Number) : [], pos = t[0] >= 0 && t[0] < 86400 ? t[0] : 0, dur = t[1] > 0 && t[1] < 86400 ? t[1] : 0;
  return { musica, musArt: texto(d.ma, 60).trim(), musApp: texto(d.mp, 24).trim() || 'Música', musIni: Date.now() - pos * 1000, musDur: dur,
    musCapa: /^[a-z0-9]{6,12}$/.test(d.mc || '') ? d.mc : null };
}
/** A atividade de qualquer pessoa (eu incluído). */
function atividadeDe(p) {
  if (p.eu || p.id === eu.id) {
    if (eu.mostrarAtv === false) return { col: [] };
    const m = st.atv.mus;
    return { icones: new Map(Object.entries(eu.jogos).filter(([, v]) => v.ic || v.cp).map(([n, v]) => [n, { ic: v.ic, cp: v.cp }])), jogo: st.atv.jogo, jogoDesde: st.atv.desde, musica: st.atv.musica, musArt: m?.artista, musApp: m?.app, musIni: m?.ini, musDur: m?.dur, capaImg: m?.capa?.img, tst: !!eu.atualizar?.experimentais,
      col: minhaColecao(), nj: totalJogos(), fixos: eu.jogosFixos };
  }
  if (p.offline) return { col: [] };
  const x = st.presenca.get(p.id) || p;
  return { ...x, capaImg: capaDe(x), icones: iconesDe(x) };
}
/** Ícones dos jogos de outra pessoa (pede os que faltam, no máximo a cada minuto). */
function iconesDe(p) {
  const c = (st.icones ||= new Map()).get(p.id) || { l: new Map(), pedida: 0 };
  st.icones.set(p.id, c);
  const nomes = [...(p.col || []).map((x) => x[0]), p.jogo].filter(Boolean);
  if (p.porta && nomes.some((n) => !c.l.has(n)) && Date.now() - c.pedida > 60000) { c.pedida = Date.now(); enviarDireto(p.ip, p.porta, { tipo: 'pedir-icones' }); }
  return c.l;
}
function enviarIcones(ip, porta) {
  if (eu.mostrarAtv === false) return;
  // os da coleção que aparece + o que está jogando agora
  const quero = new Set([...minhaColecao().map((x) => x[0]), st.atv.jogo].filter(Boolean));
  const l = Object.entries(eu.jogos).filter(([n, v]) => quero.has(n) && (v.ic || v.cp)).map(([n, v]) => [n, v.ic || '', v.cp || '']);
  if (l.length) enviarDireto(ip, porta, { tipo: 'icones', l });
}
function receberIcones(m) {
  if (!Array.isArray(m.l)) return;
  const c = (st.icones ||= new Map()).get(m.de) || { l: new Map(), pedida: Date.now() };
  for (const x of m.l.slice(0, COL_ANUNCIO + 1)) if (Array.isArray(x) && texto(x[0], 48).trim() && (icValido(x[1]) || cpValido(x[2]))) c.l.set(texto(x[0], 48).trim(), { ic: icValido(x[1]) ? x[1] : null, cp: cpValido(x[2]) ? x[2] : null });
  st.icones.set(m.de, c);
  const cp = $('cartao-perfil');
  if (cp?._pessoa?.id === m.de && cp.isConnected && cp.querySelector('.perfil-atv')) abrirCartaoPerfil(cp._pessoa, cp._ancora, true);
}
/** Na coleção a capa da Steam vem primeiro; no Jogando, o ícone (para os dois ficarem diferentes). */
const imagemJogo = (a, nome, iconePrimeiro) => { const j = a.icones?.get(nome); return !j ? null : iconePrimeiro ? (j.ic ? ['ic', j.ic] : j.cp && ['cp', j.cp]) : j.cp ? ['cp', j.cp] : j.ic && ['ic', j.ic]; };
const iconeJogo = (a, nome, iconePrimeiro) => { const [tipo, img] = imagemJogo(a, nome, iconePrimeiro) || []; if (!img) return icone('controle'); const i = el('img'); i.src = img; i.alt = ''; if (tipo === 'cp') i.className = 'capa-jogo'; return i; };
const classeJogo = (a, nome, iconePrimeiro) => { const t = imagemJogo(a, nome, iconePrimeiro)?.[0]; return t === 'cp' ? ' com-img com-capa' : t ? ' com-img' : ''; };
/** A capa de quem está ouvindo (pede quando muda, como a prévia da live). */
function capaDe(p) {
  if (!p?.musCapa || !p.porta) return null;
  const c = (st.capas ||= new Map()).get(p.id);
  if (c?.id !== p.musCapa && Date.now() - (c?.pedida || 0) > 20000) { st.capas.set(p.id, { ...c, pedida: Date.now() }); enviarDireto(p.ip, p.porta, { tipo: 'pedir-capa' }); }
  return c?.id === p.musCapa ? c.img : null;
}
function receberCapa(m) {
  if (!/^[a-z0-9]{6,12}$/.test(m.id || '') || typeof m.img !== 'string' || m.img.length > 40000 || !m.img.startsWith('data:image/jpeg;base64,')) return;
  (st.capas ||= new Map()).set(m.de, { id: m.id, img: m.img, pedida: Date.now() });
  const c = $('cartao-perfil');
  if (c?._pessoa?.id === m.de && c.querySelector('.atv-capa:not(:has(img))')) abrirCartaoPerfil(c._pessoa, c._ancora, true);
}
const relogioMus = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const tempoJogando = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
const horas = (h) => (h < 1 ? 'menos de 1 h' : (h < 10 ? h.toLocaleString(undefined, { maximumFractionDigits: 1 }) : Math.round(h)) + ' h');

/** Texto de outra pessoa (jogo, música): nunca traduz. */
const semTraduzir = (tag, cls, t) => { const e = el(tag, cls, t); e.translate = false; return e; };
/** Linha da lista de online: "Jogando X" / "Ouvindo Spotify". */
function linhaAtividade(p) {
  const a = atividadeDe(p);
  const en = eu.idioma === 'en'; // vai num lugar que não se traduz (é texto da pessoa)
  return a.jogo ? (en ? 'Playing ' : 'Jogando ') + a.jogo : a.musica ? (en ? 'Listening to ' : 'Ouvindo ') + (a.musApp || (en ? 'music' : 'música')) : '';
}

/** Bloco do cartão: jogando agora, ouvindo e a coleção. */
function blocoAtividade(p) {
  const a = atividadeDe(p), box = el('div', 'perfil-atv');
  if (a.jogo) {
    const l = el('div', 'atv-linha'), ic = el('span', 'atv-ic' + classeJogo(a, a.jogo, true)); ic.append(iconeJogo(a, a.jogo, true));
    const t = el('div', 'txt'); t.append(el('small', '', 'Jogando'), semTraduzir('b', '', a.jogo), semTraduzir('small', '', (eu.idioma === 'en' ? 'for ' : 'há ') + tempoJogando(Date.now() - a.jogoDesde)));
    l.append(ic, t); box.append(l);
  }
  if (a.musica) {
    const l = el('div', 'atv-linha'), ic = el('span', 'atv-ic atv-capa' + (a.musApp === 'Spotify' ? ' spotify' : ''));
    if (a.capaImg) { const img = el('img'); img.src = a.capaImg; img.alt = ''; ic.append(img); } else ic.append(icone('musica'));
    const t = el('div', 'txt'); t.append(el('small', '', 'Ouvindo no ' + (a.musApp || 'player')), semTraduzir('b', '', a.musica));
    if (a.musArt) t.append(semTraduzir('small', '', a.musArt));
    l.append(ic, t); box.append(l);
    if (a.musDur > 0) {
      const barra = el('div', 'atv-tempo'), ini = el('small'), fim = el('small', '', relogioMus(a.musDur)), trilho = el('i'), cheio = el('b');
      trilho.append(cheio); barra.append(ini, trilho, fim); t.append(barra);
      const pintar = () => { const s = Math.min(a.musDur, (Date.now() - a.musIni) / 1000); ini.textContent = relogioMus(s); cheio.style.width = (100 * s / a.musDur).toFixed(1) + '%'; };
      pintar();
      // só enquanto o cartão está aberto
      const v = setInterval(() => (barra.isConnected ? pintar() : clearInterval(v)), 1000);
    }
  }
  if (a.col?.length) {
    // estante: até 4 capas lado a lado (os fixos primeiro); nas minhas, o botão direito fixa ou tira
    const c = el('div', 'atv-colecao'), minha = p.eu || p.id === eu.id;
    const cab = el('div', 'atv-col-cab'); cab.append(el('span', 'rotulo-secao', 'Coleção de jogos'));
    if (a.nj > a.col.length) cab.append(el('small', 'atv-col-total', a.nj + ' jogos'));
    c.append(cab);
    const g = el('div', 'atv-jogos');
    for (const [n, h] of a.col.slice(0, COL_MOSTRA)) {
      const capa = imagemJogo(a, n)?.[0] === 'cp';
      const j = el('div', 'atv-jogo' + (n === a.jogo ? ' jogando' : '') + (capa ? ' com-capa' : '') + (minha && a.fixos?.includes(n) ? ' fixo' : '')), ic = el('span', 'atv-jogo-ic' + classeJogo(a, n)), t = el('div', 'txt');
      ic.append(iconeJogo(a, n)); t.append(semTraduzir('b', '', n), el('small', '', n === a.jogo ? 'Jogando agora' : horas(h)));
      j.dataset.dica = n; j.append(ic, t); g.append(j);
      if (minha) j.oncontextmenu = (e) => {
        e.preventDefault(); e.stopPropagation();
        const fixo = eu.jogosFixos.includes(n);
        UI.abrirMenu({ x: e.clientX, y: e.clientY }, [
          { texto: fixo ? 'Desafixar' : 'Fixar', icone: icone('fixar'), acao: () => fixarJogo(n) },
          { texto: 'Tirar da coleção', icone: icone('lixo'), perigo: true, acao: () => tirarJogo(n) },
          { texto: 'Organizar coleção', icone: icone('engrenagem'), acao: () => { UI.fecharMenu?.(); abrirConfig('perfil'); setTimeout(() => $('cfg-jogos')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120); } },
        ]);
      };
    }
    c.append(g); box.append(c);
  }
  return box.children.length ? box : null;
}

/** Insígnias ao lado da @tag. */
function insigniasDe(p) {
  const id = p.eu ? eu.id : p.id, a = atividadeDe(p), l = [];
  // coroa só para o dono DESTE servidor (antes aparecia para quem tinha criado qualquer servidor)
  const srvAqui = st.srv !== 'geral' && eu.servidores.find((e) => e.id === st.srv);
  if (srvAqui && (srvAqui.rec?.dono || srvAqui.dono) === id) l.push(['coroa', 'Dono do servidor', 'dono']);
  if (a.tst) l.push(['frasco', 'Testa versões experimentais', 'tester']);
  if (Math.max(a.nj || 0, a.col?.length || 0) >= 5) l.push(['controle', 'Colecionador: 5 jogos ou mais', 'jogador']);
  if (!l.length) return null;
  const box = el('span', 'insignias');
  for (const [ic, dica, cls] of l) { const s = el('span', 'insignia ' + cls); s.append(icone(ic)); s.dataset.dica = dica; s.setAttribute('aria-label', dica); box.append(s); }
  return box;
}

Object.assign(ICONES, {
  controle: '<path class="d" d="M7.5 7h9a5 5 0 0 1 4.9 4l.8 4.2a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-2.1 2.4a2.6 2.6 0 0 1-4.5-2.2l.8-4.2A5 5 0 0 1 7.5 7Z"/><path d="M7.5 7h9a5 5 0 0 1 4.9 4l.8 4.2a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-2.1 2.4a2.6 2.6 0 0 1-4.5-2.2l.8-4.2A5 5 0 0 1 7.5 7Z"/><path d="M7 10v3M5.5 11.5h3"/><path d="M15.5 11h.01M17.5 12.5h.01" stroke-width="2.4"/>',
  frasco: '<path class="d" d="M9 3h6v5.5l4.6 8.3A2.5 2.5 0 0 1 17.4 20.5H6.6a2.5 2.5 0 0 1-2.2-3.7L9 8.5Z"/><path d="M8 3h8M9 3v5.5l-4.6 8.3A2.5 2.5 0 0 0 6.6 20.5h10.8a2.5 2.5 0 0 0 2.2-3.7L15 8.5V3"/><path d="M6.5 14h11"/>',
});
