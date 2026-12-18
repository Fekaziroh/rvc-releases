// Atividades: "Jogando" (com o tempo), "Ouvindo" (capa e tempo), coleção de jogos e insígnias.
// O Rust olha as janelas abertas e os controles de mídia do Windows (atividade.rs). A cada 5 s.

const ATV_MS = 5000, COL_MAX = 60, COL_ANUNCIO = 8, COL_MOSTRA = 4;
st.atv = { jogo: null, desde: 0, musica: null };

function jogosValidos(o) {
  const r = {};
  if (!o || typeof o !== 'object') return r;
  for (const [k, v] of Object.entries(o).slice(-COL_MAX)) {
    const nome = texto(k, 48).trim();
    if (nome && v && typeof v === 'object') r[nome] = { s: Math.max(0, Number(v.s) | 0), u: Math.max(0, Number(v.u) || 0), ...(icValido(v.ic) && { ic: v.ic }), ...(cpValido(v.cp) && { cp: v.cp }), ...(Number(v.ct) > 0 && !cpValido(v.cp) && { ct: Number(v.ct) }) };
  }
  return r;
}

const icValido = (x) => typeof x === 'string' && x.length < 24000 && IMG_B64.png.test(x);
const cpValido = (x) => typeof x === 'string' && x.length < 30000 && IMG_B64.jpg.test(x); // capa da Steam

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
    if (Math.floor(c.s / 300) !== Math.floor(antes / 300)) salvarEmBreve(); // grava o tempo a cada 5 min (o perfil inteiro vai junto), não a cada leitura
  }
  // (só a música conta: abrir ou fechar um jogo fazia todo mundo baixar a mesma capa de novo)
  const mudouMus = musica !== st.atv.musica || m?.artista !== st.atv.mus?.artista;
  const mudou = mudouMus || jogo !== st.atv.jogo;
  const capa = !m?.capa ? null : !mudouMus && st.atv.mus?.capa ? st.atv.mus.capa : { id: agora.toString(36), img: m.capa };
  const mus = m && { artista: m.artista, app: m.app, ini: agora - m.pos * 1000, dur: m.dur, capa };
  // jogo novo: conta desde que o processo abriu (reiniciar o RVC! não zera o tempo de jogo)
  const ini = typeof a.jogo_ini === 'number' && a.jogo_ini <= agora && agora - a.jogo_ini < 7 * 864e5 ? a.jogo_ini : agora;
  st.atv = { jogo, musica, mus, desde: jogo && jogo === st.atv.jogo ? st.atv.desde : jogo ? ini : 0, ult: agora };
  if (jogo && !eu.jogos[jogo]) { eu.jogos[jogo] = { s: 0, u: agora }; podarColecao(); salvarEmBreve(); }
  if (jogo && icValido(a.jogo_ic) && eu.jogos[jogo].ic !== a.jogo_ic) { eu.jogos[jogo].ic = a.jogo_ic; salvarEmBreve(); if (!mudou) render(); }
  if (jogo && cpValido(a.jogo_capa) && eu.jogos[jogo].cp !== a.jogo_capa) { eu.jogos[jogo].cp = a.jogo_capa; salvarEmBreve(); if (!mudou) render(); }
  // jogo aberto sem capa (a Steam do PC não guardou): a coleção mostra a capa da loja, o Jogando segue com o ícone
  else if (jogo && !eu.jogos[jogo].cp) capasQueFaltam(jogo);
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
  if ($('perfil-previa')?.isConnected && typeof renderPrevia === 'function') renderPrevia();
  const cp = $('cartao-perfil');
  if (cp?.isConnected && !cp.classList.contains('oculto') && (cp._pessoa?.eu || cp._pessoa?.id === eu.id)) abrirCartaoPerfil(cp._pessoa, cp._ancora, true);
}
/** Meu Perfil: cada capa da estante ganha fixar e tirar por cima, e dá para arrastar para trocar a ordem. */
function editarJogoNaEstante(j, ic, n, visiveis) {
  const fixo = eu.jogosFixos.includes(n), acoes = el('div', 'atv-jogo-acoes');
  const pin = el('button', 'gota sem-borda' + (fixo ? ' sel' : '')); pin.type = 'button'; pin.append(icone('fixar'));
  pin.dataset.dica = fixo ? 'Desafixar' : 'Fixar'; pin.setAttribute('aria-label', pin.dataset.dica);
  pin.onclick = (e) => { e.stopPropagation(); fixarJogo(n); };
  const x = el('button', 'gota sem-borda'); x.type = 'button'; x.append(icone('fechar'));
  x.dataset.dica = 'Tirar da coleção'; x.setAttribute('aria-label', x.dataset.dica);
  x.onclick = (e) => { e.stopPropagation(); tirarJogo(n); };
  acoes.append(pin, x); ic.append(acoes);
  j.draggable = true;
  j.ondragstart = (e) => { e.dataTransfer.setData('text/rvc-jogo', n); e.dataTransfer.effectAllowed = 'move'; j.classList.add('arrastando'); UI.esconderDica?.(); };
  j.ondragend = () => { j.classList.remove('arrastando'); document.querySelectorAll('.atv-jogo.alvo').forEach((o) => o.classList.remove('alvo')); };
  j.ondragover = (e) => { if (e.dataTransfer.types.includes('text/rvc-jogo')) { e.preventDefault(); j.classList.add('alvo'); } };
  j.ondragleave = () => j.classList.remove('alvo');
  j.ondrop = (e) => {
    e.preventDefault(); j.classList.remove('alvo');
    const de = e.dataTransfer.getData('text/rvc-jogo');
    if (!de || de === n) return;
    // a ordem nova fica fixada (é o que a pessoa montou)
    const l = [...visiveis], i = l.indexOf(de), k = l.indexOf(n);
    if (i < 0 || k < 0) return;
    [l[i], l[k]] = [l[k], l[i]];
    eu.jogosFixos = l.slice(0, COL_MOSTRA);
    mudouColecao();
  };
}
/** Lista dos jogos que não estão na estante: escolher um põe ele lá (no lugar do último, se a estante estiver cheia). */
function menuOutrosJogos(ancora, visiveis) {
  const a = { icones: new Map(Object.entries(eu.jogos).map(([n, v]) => [n, { ic: v.ic, cp: v.cp }])) };
  const outros = Object.entries(eu.jogos).filter(([n]) => !visiveis.includes(n)).sort((x, y) => y[1].u - x[1].u).slice(0, 14);
  UI.abrirMenu({ ancora }, [{ rotulo: 'Pôr na estante' }, ...outros.map(([n, v]) => {
    const ic = el('span', 'menu-jogo-ic' + classeJogo(a, n, true)); ic.append(iconeJogo(a, n, true));
    const fora = (eu.jogosOcultos || []).includes(n);
    return { texto: n, icone: ic, dica: horas(Math.round(v.s / 360) / 10) + (fora ? ' · tirado' : ''), acao: () => {
      if (fora) eu.jogosOcultos.splice(eu.jogosOcultos.indexOf(n), 1);
      // entra no fim da estante (com ela cheia, no lugar do último) e a estante montada fica fixada
      eu.jogosFixos = [...visiveis.slice(0, COL_MOSTRA - 1), n];
      mudouColecao();
    } };
  })]);
}
/** Jogos da coleção sem capa: procura na Steam do PC pelo nome (a capa só vinha enquanto o jogo estava aberto). */
// sem achar a capa (nem no PC nem na loja), tenta de novo só depois de uma semana; o jogo aberto agora, a cada 10 min
const CAPA_DE_NOVO = 7 * 864e5;
let capasBuscando = false;
async function capasQueFaltam(agora = null) {
  if (capasBuscando) return;
  const faltam = Object.entries(eu.jogos).filter(([n, v]) => !v.cp && (n === agora ? !(v.ct > Date.now() - 6e5) : !(v.ct > Date.now() - CAPA_DE_NOVO)))
    .sort((x, y) => (x[0] === agora ? -1 : y[0] === agora ? 1 : y[1].u - x[1].u)).map(([n]) => n).slice(0, 8);
  if (!faltam.length) return;
  capasBuscando = true;
  let l;
  try { l = await invoke('capas_jogos', { nomes: faltam }); } catch { l = []; } finally { capasBuscando = false; }
  let mudou = false;
  for (const [n, cp] of Array.isArray(l) ? l : []) if (eu.jogos[n] && !eu.jogos[n].cp && cpValido(cp)) { eu.jogos[n].cp = cp; delete eu.jogos[n].ct; mudou = true; }
  for (const n of faltam) if (eu.jogos[n] && !eu.jogos[n].cp) { eu.jogos[n].ct = Date.now(); mudou = true; }
  if (mudou) { salvarEmBreve(); anunciar(); render(); if ($('perfil-previa')?.isConnected && typeof renderPrevia === 'function') renderPrevia(); }
}
function iniciarAtividade() {
  eu.jogos = jogosValidos(eu.jogos);
  capasQueFaltam();
  lerAtividade();
  // patente nova: um aviso uma vez (na abertura ou com o app aberto na virada do dia)
  const verPatente = () => {
    const pt = patenteDe(eu.desde);
    if (!pt || eu.patenteVista === pt.nome) return;
    const primeira = !eu.patenteVista; // quem já tinha tempo não ganha aviso de todas as que passou
    eu.patenteVista = pt.nome; salvarEmBreve();
    if (!primeira && !souCopiaTeste()) aviso(`Nova patente: ${pt.nome}`, 'ok');
  };
  setTimeout(verPatente, 8000); setInterval(verPatente, 36e5);
  setInterval(() => lerAtividade(), ATV_MS); // pela variável: dá para trocar nos testes
  // tempo ao vivo (insígnia Streamer): soma de minuto em minuto; grava a cada 5 min ao vivo e quando a live acaba
  let aoVivoAntes = false, min = 0;
  setInterval(() => {
    const agora = transmitindo() && !st.soAudio;
    if (agora) { eu.horasLive += 60000; if (++min % 5 === 0) salvarEmBreve(); if (eu.horasLive % 36e5 < 60000) anunciar(); }
    else if (aoVivoAntes) salvarEmBreve();
    aoVivoAntes = agora;
  }, 60000);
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
    musCapa: typeof d.mc === 'string' && /^[a-z0-9]{6,12}$/.test(d.mc) ? d.mc : null };
}
/** A atividade de qualquer pessoa (eu incluído). */
function atividadeDe(p) {
  if (p.eu || p.id === eu.id) {
    if (eu.mostrarAtv === false) return { col: [] };
    const m = st.atv.mus;
    return { icones: new Map(Object.entries(eu.jogos).filter(([, v]) => v.ic || v.cp).map(([n, v]) => [n, { ic: v.ic, cp: v.cp }])), jogo: st.atv.jogo, jogoDesde: st.atv.desde, musica: st.atv.musica, musArt: m?.artista, musApp: m?.app, musIni: m?.ini, musDur: m?.dur, capaImg: m?.capa?.img, tst: !!eu.atualizar?.experimentais,
      col: minhaColecao(), nj: totalJogos(), fixos: eu.jogosFixos };
  }
  if (p.offline) { // o que ficou guardado da última vez que a pessoa apareceu
    const c = eu.conhecidos[p.id];
    return { col: c?.col || [], nj: c?.nj || c?.col?.length || 0, tst: !!c?.tst, icones: iconesGuardados(p.id) };
  }
  const x = st.presenca.get(p.id) || p;
  return { ...x, capaImg: capaDe(x), icones: iconesDe(x) };
}
/** Ícones dos jogos de outra pessoa (pede os que faltam, no máximo a cada minuto). */
function iconesDe(p) {
  iconesGuardados(p.id); // o que ficou no disco aparece na hora; o que faltar é pedido
  const c = st.icones.get(p.id);
  // só os que o cartão mostra: as primeiras capas da estante e o jogo aberto agora
  const nomes = [...new Set([...(p.col || []).slice(0, COL_MOSTRA).map((x) => x[0]), p.jogo].filter((n) => typeof n === 'string' && n))];
  // pede de novo só se faltar outro jogo: jogo sem imagem nenhuma nunca chega (antes, pedia tudo a cada minuto)
  const faltam = nomes.filter((n) => !c.l.has(n)).sort().join('|');
  if (p.porta && faltam && faltam !== c.faltou && Date.now() - c.pedida > 60000) { c.pedida = Date.now(); c.faltou = faltam; enviarDireto(p.ip, p.porta, { tipo: 'pedir-icones', n: nomes }); }
  return c.l;
}
/** Ícones e capas guardados no disco (pessoa offline, ou recém-chegada antes de responder). Lê uma vez por pessoa. */
function iconesGuardados(id) {
  const c = (st.icones ||= new Map()).get(id) || { l: new Map(), pedida: 0 };
  st.icones.set(id, c);
  if (!c.disco) {
    c.disco = true;
    invoke('jogos_ler', { dono: id }).then((l) => {
      let veio = false;
      for (const x of Array.isArray(l) ? l : []) if (Array.isArray(x) && !c.l.has(x[0]) && (icValido(x[1]) || cpValido(x[2]))) { c.l.set(x[0], { ic: icValido(x[1]) ? x[1] : null, cp: cpValido(x[2]) ? x[2] : null }); veio = true; }
      const cp = $('cartao-perfil');
      if (veio && cp?._pessoa?.id === id && cp.isConnected && !cp.classList.contains('oculto') && cp.querySelector('.perfil-atv')) abrirCartaoPerfil(cp._pessoa, cp._ancora, true);
    }).catch(() => {});
  }
  return c.l;
}
function enviarIcones(ip, porta, pedidos) {
  if (eu.mostrarAtv === false) return;
  // os da coleção que aparece + o que está jogando agora; quem pede os nomes recebe só esses (versões antigas: todos)
  let quero = new Set([...minhaColecao().map((x) => x[0]), st.atv.jogo].filter(Boolean));
  if (Array.isArray(pedidos)) { const p = new Set(pedidos.slice(0, COL_ANUNCIO + 1).filter((n) => typeof n === 'string')); quero = new Set([...quero].filter((n) => p.has(n))); }
  const l = Object.entries(eu.jogos).filter(([n, v]) => quero.has(n) && (v.ic || v.cp)).map(([n, v]) => [n, v.ic || '', v.cp || '']);
  if (l.length) enviarDireto(ip, porta, { tipo: 'icones', l });
}
function receberIcones(m) {
  if (!Array.isArray(m.l)) return;
  const c = (st.icones ||= new Map()).get(m.de) || { l: new Map(), pedida: Date.now() };
  let novo = false;
  for (const x of m.l.slice(0, COL_ANUNCIO + 1)) {
    const n = Array.isArray(x) && texto(x[0], 48).trim();
    if (!n || !(icValido(x[1]) || cpValido(x[2]))) continue;
    const v = { ic: icValido(x[1]) ? x[1] : null, cp: cpValido(x[2]) ? x[2] : null }, ja = c.l.get(n);
    if (!ja || ja.ic !== v.ic || ja.cp !== v.cp) { c.l.set(n, v); novo = true; }
  }
  while (c.l.size > 40) c.l.delete(c.l.keys().next().value); // lista de outro PC não cresce sem fim
  st.icones.set(m.de, c);
  // guarda no disco: o perfil continua com a coleção quando a pessoa sair
  if (typeof m.de === 'string' && !st.presenca.get(m.de)?.teste) {
    const l = [...c.l].slice(-12).map(([n, v]) => [n, v.ic || '', v.cp || '']), assin = l.map((x) => x[0] + x[1].length + x[2].length).join('|');
    if (c.salvo !== assin) { c.salvo = assin; invoke('jogos_guardar', { dono: m.de, l }).catch(() => {}); }
  }
  const cp = $('cartao-perfil');
  if (novo && cp?._pessoa?.id === m.de && cp.isConnected && !cp.classList.contains('oculto') && cp.querySelector('.perfil-atv')) abrirCartaoPerfil(cp._pessoa, cp._ancora, true);
}
/** Na coleção a capa da Steam vem primeiro; no Jogando, o ícone (para os dois ficarem diferentes). */
const imagemJogo = (a, nome, iconePrimeiro) => { const j = a.icones?.get(nome); return !j ? null : iconePrimeiro ? (j.ic ? ['ic', j.ic] : j.cp && ['cp', j.cp]) : j.cp ? ['cp', j.cp] : j.ic && ['ic', j.ic]; };
const iconeJogo = (a, nome, iconePrimeiro) => { const [tipo, img] = imagemJogo(a, nome, iconePrimeiro) || []; if (!img) return icone('controle'); const i = el('img'); i.src = img; i.alt = ''; if (tipo === 'cp') i.className = 'capa-jogo'; return i; };
/** Jogo sem capa (Epic, Riot, fora da Steam): o fundo do bloco pega a cor do ícone. */
const corIcone = new Map();
function corDoIcone(src, alvo) {
  const c = corIcone.get(src);
  if (c) { if (c !== '-') alvo.style.setProperty('--cor-ic', c); return; }
  const img = new Image();
  img.onload = () => {
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 16;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 16, 16);
      const px = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < px.length; i += 4) {
        const a = px[i + 3], mx = Math.max(px[i], px[i + 1], px[i + 2]), mn = Math.min(px[i], px[i + 1], px[i + 2]);
        if (a < 128 || mx < 40 || mx - mn < 25) continue; // transparente, preto ou cinza não contam
        r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++;
      }
      const cor = n > 6 ? `rgb(${Math.round(r / n)} ${Math.round(gg / n)} ${Math.round(b / n)})` : '-';
      corIcone.set(src, cor);
      if (cor !== '-') alvo.style.setProperty('--cor-ic', cor);
    } catch { corIcone.set(src, '-'); }
  };
  img.src = src;
}
const classeJogo = (a, nome, iconePrimeiro) => { const t = imagemJogo(a, nome, iconePrimeiro)?.[0]; return t === 'cp' ? ' com-img com-capa' : t ? ' com-img' : ''; };
/** A capa de quem está ouvindo (pede quando muda, como a prévia da live). */
function capaDe(p) {
  if (!p?.musCapa || !p.porta) return null;
  const c = (st.capas ||= new Map()).get(p.id);
  if (c?.id !== p.musCapa && Date.now() - (c?.pedida || 0) > 20000) { st.capas.set(p.id, { ...c, pedida: Date.now() }); enviarDireto(p.ip, p.porta, { tipo: 'pedir-capa' }); }
  return c?.id === p.musCapa ? c.img : null;
}
function receberCapa(m) {
  if (typeof m.id !== 'string' || !/^[a-z0-9]{6,12}$/.test(m.id) || typeof m.img !== 'string' || m.img.length > 40000 || !IMG_B64.jpg.test(m.img)) return;
  (st.capas ||= new Map()).set(m.de, { id: m.id, img: m.img, pedida: Date.now() });
  const c = $('cartao-perfil');
  if (c?._pessoa?.id === m.de && !c.classList.contains('oculto') && c.querySelector('.atv-capa:not(:has(img))')) abrirCartaoPerfil(c._pessoa, c._ancora, true);
}
const relogioMus = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const tempoJogando = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); };
const horas = (h) => (h < 1 ? 'menos de 1 h' : (h < 10 ? h.toLocaleString(undefined, { maximumFractionDigits: 1 }) : Math.round(h)) + ' h');

/** Texto de outra pessoa (jogo, música): nunca traduz. */
const semTraduzir = (tag, cls, t) => { const e = el(tag, cls, t); e.translate = false; return e; };
/** Linha da lista de online: "Jogando X" / "Ouvindo Spotify". */
function linhaAtividade(p) {
  // só o texto: atividadeDe pede ícones e capa, e a lista de online pedia tudo de todo mundo sem mostrar nada disso
  const minha = p.eu || p.id === eu.id;
  if (minha && eu.mostrarAtv === false) return '';
  const a = minha ? { jogo: st.atv.jogo, musica: st.atv.musica, musApp: st.atv.mus?.app } : p.offline ? {} : (st.presenca.get(p.id) || p);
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
      const v = setInterval(() => (barra.isConnected && barra.offsetParent ? pintar() : clearInterval(v)), 1000); // fechado (escondido) também para
    }
  }
  const minha = p.eu || p.id === eu.id, editar = minha && p.editar && eu.mostrarAtv !== false;
  if (a.col?.length || (editar && Object.keys(eu.jogos).length)) {
    // estante: até 4 capas lado a lado (os fixos primeiro); nas minhas, o botão direito fixa ou tira
    // em Meu Perfil a estante se edita ali mesmo: arrastar troca a ordem, fixar, tirar e o + põe outro jogo
    const c = el('div', 'atv-colecao' + (editar ? ' editando' : ''));
    const cab = el('div', 'atv-col-cab'); cab.append(el('span', 'rotulo-secao', 'Coleção de jogos'));
    if (a.nj > a.col.length) cab.append(el('small', 'atv-col-total', a.nj + ' jogos'));
    c.append(cab);
    const g = el('div', 'atv-jogos');
    for (const [n, h] of a.col.slice(0, COL_MOSTRA)) {
      const capa = imagemJogo(a, n)?.[0] === 'cp';
      const j = el('div', 'atv-jogo' + (n === a.jogo ? ' jogando' : '') + (capa ? ' com-capa' : '') + (minha && a.fixos?.includes(n) ? ' fixo' : '')), ic = el('span', 'atv-jogo-ic' + classeJogo(a, n)), t = el('div', 'txt');
      ic.append(iconeJogo(a, n)); t.append(semTraduzir('b', '', n), el('small', '', n === a.jogo ? 'Jogando agora' : horas(h)));
      const im = imagemJogo(a, n);
      if (im?.[0] === 'ic') corDoIcone(im[1], ic);
      j.dataset.dica = n; j.append(ic, t); g.append(j);
      if (editar) editarJogoNaEstante(j, ic, n, a.col.map((x) => x[0]));
      if (minha) j.oncontextmenu = (e) => {
        e.preventDefault(); e.stopPropagation();
        const fixo = eu.jogosFixos.includes(n);
        UI.abrirMenu({ x: e.clientX, y: e.clientY }, [
          { texto: fixo ? 'Desafixar' : 'Fixar', icone: icone('fixar'), acao: () => fixarJogo(n) },
          { texto: 'Tirar da coleção', icone: icone('lixo'), perigo: true, acao: () => tirarJogo(n) },
          !editar && { texto: 'Organizar coleção', icone: icone('engrenagem'), acao: () => { UI.fecharMenu?.(); abrirConfig('perfil'); setTimeout(() => $('perfil-previa')?.querySelector('.atv-colecao')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120); } },
        ]);
      };
    }
    if (editar && a.col.length < Object.keys(eu.jogos).length) {
      // o + abre a lista dos outros jogos (os tirados também), para pôr na estante
      const mais = el('button', 'atv-jogo atv-jogo-mais'); mais.type = 'button'; mais.dataset.dica = 'Pôr outro jogo';
      const ic = el('span', 'atv-jogo-ic'); ic.append(icone('mais')); mais.append(ic, el('div', 'txt'));
      mais.onclick = (e) => { e.stopPropagation(); menuOutrosJogos(mais, a.col.map((x) => x[0])); };
      if (a.col.length < COL_MOSTRA) g.append(mais);
      else { mais.className = 'gota sem-borda atv-col-mais'; mais.replaceChildren(icone('mais')); cab.append(mais); }
    }
    c.append(g); box.append(c);
  }
  return box.children.length ? box : null;
}

// ------------------------------------------------------------ insígnias: emblemas com forma, tom pastel e símbolo próprios
// Ficam ao lado do apelido. A patente sobe com o tempo de RVC! (Recruta, Cabo, Sargento, Tenente, Veterano, Lenda);
// Streamer e Colecionador têm bronze, prata e ouro.
const FUNDADOR_ATE = Date.UTC(2026, 11, 1); // entrou no grupo em novembro de 2026, quando o RVC! começou
// cada insígnia tem o seu tom pastel; o nível (bronze, prata, ouro) aparece no aro, no filete de dentro e, no ouro, em faíscas
const TONS = {
  dono: ['#fff4cf', '#f3cd6a', '#b7862a'], fundador: ['#efe3ff', '#b993ee', '#6f4bb0'], veterano: ['#dcf7ee', '#7fd1b4', '#2f8a6c'],
  streamer: ['#ffe1e6', '#f39aa9', '#b8475c'], tester: ['#dcf3ff', '#86c9ef', '#2f7fae'], jogador: ['#e6f7d6', '#a3d97f', '#4c8f2b'],
};
const NIVEIS = { bronze: ['#e3a77c', '#a8653b', 1.5], prata: ['#eef2f7', '#9aa7b8', 1.7], ouro: ['#ffe9a3', '#d9a521', 1.9] };
const FORMAS = {
  escudo: 'M12 1.6 20.6 4.6v6.6c0 5.3-3.6 9.7-8.6 11.2C7 20.9 3.4 16.5 3.4 11.2V4.6Z',
  estrela: 'M12.00 0.60L14.48 2.73L17.70 2.13L18.79 5.21L21.87 6.30L21.27 9.52L23.40 12.00L21.27 14.48L21.87 17.70L18.79 18.79L17.70 21.87L14.48 21.27L12.00 23.40L9.52 21.27L6.30 21.87L5.21 18.79L2.13 17.70L2.73 14.48L0.60 12.00L2.73 9.52L2.13 6.30L5.21 5.21L6.30 2.13L9.52 2.73Z', // selo com 12 pontas
  hexagono: 'M12 1.4 21.2 6.7v10.6L12 22.6 2.8 17.3V6.7Z',
  circulo: 'M12 1.6a10.4 10.4 0 1 1 0 20.8 10.4 10.4 0 0 1 0-20.8Z',
  losango: 'M12 1.2 22.8 12 12 22.8 1.2 12Z',
  quadrado: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Z',
};
const SIMBOLOS = {
  estrelas: (n) => (n === 1 ? [[12, 12, 1]] : [[8.6, 13, .82], [15.4, 13, .82]]).map(([x, y, k]) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-5.2l1.5 3.1 3.4.5-2.5 2.4.6 3.4L0 2.6l-3 1.6.6-3.4-2.5-2.4 3.4-.5Z" fill="#fff"/>`).join(''),
  louros: '<path d="M8.2 17.6c-2.6-1.6-3.6-4.6-2.6-7.8M15.8 17.6c2.6-1.6 3.6-4.6 2.6-7.8" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><path d="M5.4 12.2l-1.6-.6M5.9 14.6l-1.5.2M7 16.6l-1.2.8M18.6 12.2l1.6-.6M18.1 14.6l1.5.2M17 16.6l1.2.8" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><path d="M12 6.4l1.45 2.95 3.25.47-2.35 2.3.55 3.24L12 13.84l-2.9 1.52.55-3.24-2.35-2.3 3.25-.47Z" fill="#fff"/>',
  coroa: '<path d="M6.5 15.5h11l1.2-7-3.7 2.6L12 6.3 9 11.1 5.3 8.5Z" fill="#fff"/><path d="M6.8 17.2h10.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
  estrela: '<path d="M12 6.6l1.65 3.4 3.75.5-2.73 2.6.67 3.7L12 15.06 8.66 16.8l.67-3.7-2.73-2.6 3.75-.5Z" fill="#fff"/>',
  divisas: (n) => [0, 1, 2].slice(0, n).map((i) => `<path d="M7.4 ${11.6 + i * 3.1 - (n - 1) * 1.55}l4.6-2.6 4.6 2.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`).join(''),
  live: '<circle cx="12" cy="12" r="2.1" fill="#fff"/><path d="M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8M6.4 6.4a8 8 0 0 0 0 11.2M17.6 6.4a8 8 0 0 1 0 11.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>',
  frasco: '<path d="M10 6.2h4M10.6 6.2v3.6l-3.2 5.6a1.5 1.5 0 0 0 1.3 2.3h6.6a1.5 1.5 0 0 0 1.3-2.3l-3.2-5.6V6.2" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.6 14.2h6.8l.9 1.6a.9.9 0 0 1-.8 1.3H8.5a.9.9 0 0 1-.8-1.3Z" fill="#fff"/>',
  controle: '<path d="M8.6 8.4h6.8a3.6 3.6 0 0 1 3.5 2.9l.6 3a1.9 1.9 0 0 1-3.3 1.6l-1.5-1.7H9.3l-1.5 1.7a1.9 1.9 0 0 1-3.3-1.6l.6-3a3.6 3.6 0 0 1 3.5-2.9Z" fill="#fff"/><path d="M8.3 10.6v2.2M7.2 11.7h2.2" stroke="#0006" stroke-width="1.1" stroke-linecap="round"/><circle cx="15.2" cy="11.2" r=".75" fill="#0006"/><circle cx="16.4" cy="12.5" r=".75" fill="#0006"/>',
};
let emblemaSeq = 0;
/** Um emblema em SVG: forma com degradê pastel, aro na cor do nível, filete claro por dentro, brilho em cima e o símbolo. */
function emblema(forma, tom, simbolo, nivel) {
  const [c1, c2, c3] = TONS[tom], id = 'em' + ++emblemaSeq, d = FORMAS[forma], nv = NIVEIS[nivel];
  const aro = nv ? `url(#${id}a)` : c3, larg = nv ? nv[2] : 1.2;
  const faiscas = nivel === 'ouro' ? '<path d="M19.6 1.2l.55 1.45 1.45.55-1.45.55-.55 1.45-.55-1.45-1.45-.55 1.45-.55Z M4.2 17.6l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4Z" fill="#fffbe6" stroke="#d9a521" stroke-width=".35"/>' : '';
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset=".6" stop-color="${c2}"/><stop offset="1" stop-color="${c3}" stop-opacity=".85"/></linearGradient>
    ${nv ? `<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${nv[0]}"/><stop offset=".5" stop-color="${nv[1]}"/><stop offset="1" stop-color="${nv[0]}"/></linearGradient>` : ''}
    <radialGradient id="${id}b" cx=".5" cy="0" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <clipPath id="${id}c"><path d="${d}"/></clipPath></defs>
    <path d="${d}" fill="url(#${id}g)" stroke="${aro}" stroke-width="${larg}" stroke-linejoin="round"/>
    <g clip-path="url(#${id}c)"><ellipse cx="12" cy="2.5" rx="13" ry="9" fill="url(#${id}b)"/><path d="${d}" fill="none" stroke="${nivel === 'ouro' || nivel === 'prata' ? (nv[0]) : '#fff'}" stroke-opacity="${nivel === 'ouro' || nivel === 'prata' ? .9 : .5}" stroke-width="1.4" transform="translate(12 12) scale(.82) translate(-12 -12)"/></g>
    <g transform="translate(0 .6)" opacity=".3">${simbolo.replace(/#fff/g, c3)}</g>
    <g>${simbolo}</g>${faiscas}</svg>`;
}
// patentes: o tempo desde o primeiro uso do RVC! (dias), com o símbolo e a cor do aro
const PATENTES = [
  [7, 'Recruta', () => SIMBOLOS.divisas(1), 'bronze'], [30, 'Cabo', () => SIMBOLOS.divisas(2), 'bronze'],
  [90, 'Sargento', () => SIMBOLOS.divisas(3), 'prata'], [180, 'Tenente', () => SIMBOLOS.estrelas(1), 'prata'],
  [365, 'Veterano', () => SIMBOLOS.estrelas(2), 'ouro'], [730, 'Lenda', () => SIMBOLOS.louros, 'ouro'],
];
const tempoTexto = (dias) => (dias >= 365 ? `${Math.floor(dias / 365)} ano${dias >= 730 ? 's' : ''}` : dias >= 30 ? `${Math.max(1, Math.floor(dias / 30.44))} ${dias >= 61 ? 'meses' : 'mês'}` : `${dias} dia${dias === 1 ? '' : 's'}`);
function patenteDe(desde) {
  if (!desde) return null;
  const dias = Math.floor((Date.now() - desde) / 864e5);
  let i = -1;
  for (let k = 0; k < PATENTES.length; k++) if (dias >= PATENTES[k][0]) i = k;
  if (i < 0) return null;
  const [, nome, simb, nivel] = PATENTES[i], prox = PATENTES[i + 1];
  return { nome, simbolo: simb(), nivel, sub: `${tempoTexto(dias)} de RVC!` + (prox ? ` · ${prox[1]} em ${tempoTexto(prox[0] - dias)}` : '') };
}
const nivelDe = (v, [b, p, o]) => (v >= o ? 'ouro' : v >= p ? 'prata' : v >= b ? 'bronze' : null);
const NOME_NIVEL = { bronze: 'bronze', prata: 'prata', ouro: 'ouro' };
// escadas das insígnias com nível: [mínimo, nome, nível, texto do mínimo]
const ESCADAS = {
  veterano: { titulo: 'Patentes', passos: () => PATENTES.map(([d, n, , nv]) => [d, n, nv, tempoTexto(d)]), simbolo: (i) => PATENTES[i][2](), forma: 'hexagono' },
  streamer: { titulo: 'Streamer', passos: () => [[5, 'Streamer bronze', 'bronze', '5 h'], [25, 'Streamer prata', 'prata', '25 h'], [100, 'Streamer ouro', 'ouro', '100 h']], simbolo: () => SIMBOLOS.live, forma: 'circulo' },
  jogador: { titulo: 'Colecionador', passos: () => [[5, 'Colecionador bronze', 'bronze', '5 jogos'], [15, 'Colecionador prata', 'prata', '15 jogos'], [30, 'Colecionador ouro', 'ouro', '30 jogos']], simbolo: () => SIMBOLOS.controle, forma: 'quadrado' },
};
function escadaDe(tom, valor) {
  const e = ESCADAS[tom], passos = e.passos();
  let atual = -1;
  passos.forEach(([min], i) => { if (valor >= min) atual = i; });
  return [{ rotulo: e.titulo }, ...passos.map(([, nome, nivel, req], i) => {
    const ic = el('span', 'insignia mini ' + tom + ' ' + nivel + (i > atual ? ' falta' : ''));
    ic.innerHTML = emblema(e.forma, tom, e.simbolo(i), nivel); // desenho nosso
    return { icone: ic, texto: nome, dica: req, marcado: i === atual };
  })];
}
function insigniasDe(p) {
  const id = p.eu ? eu.id : p.id, a = atividadeDe(p), l = [];
  // coroa só para o dono DESTE servidor, o Geral incluído (antes o Geral ficava de fora)
  if (id && donoServidor() === id) l.push(['escudo', 'dono', SIMBOLOS.coroa, 'Dono do servidor', 'Criou este servidor', null]);
  const desde = p.eu ? eu.desde : (p.dg || 0) * 864e5;
  if (desde && desde < FUNDADOR_ATE) l.push(['estrela', 'fundador', SIMBOLOS.estrela, 'Fundador', 'Desde o começo do RVC!', null]);
  const pt = patenteDe(desde);
  if (pt) l.push(['hexagono', 'veterano', pt.simbolo, pt.nome, pt.sub, pt.nivel]);
  const horas = p.eu ? Math.floor(eu.horasLive / 36e5) : p.hl || 0, ns = nivelDe(horas, [5, 25, 100]);
  if (ns) l.push(['circulo', 'streamer', SIMBOLOS.live, `Streamer ${NOME_NIVEL[ns]}`, `${horas} horas ao vivo`, ns]);
  if (a.tst) l.push(['losango', 'tester', SIMBOLOS.frasco, 'Tester', '', null]); // só o título: o nome diz por si
  const jogos = Math.max(a.nj || 0, a.col?.length || 0), nj = nivelDe(jogos, [5, 15, 30]);
  if (nj) l.push(['quadrado', 'jogador', SIMBOLOS.controle, `Colecionador ${NOME_NIVEL[nj]}`, `${jogos} jogos na coleção`, nj]);
  if (!l.length) return null;
  const box = el('span', 'insignias');
  for (const [forma, tom, simb, nome, sub, nivel] of l) {
    const s = el('span', 'insignia ' + tom + (nivel ? ' ' + nivel : ''));
    s.innerHTML = emblema(forma, tom, simb, nivel); // desenho nosso, sem nada vindo de outra pessoa
    s.dataset.dica = sub ? `${nome}|${sub}` : nome; s.setAttribute('aria-label', nome);
    const esc = ESCADAS[tom];
    if (esc) { // clicar mostra a escada inteira (o que já tem e o que falta)
      s.classList.add('clicavel'); s.tabIndex = 0; s.setAttribute('role', 'button');
      const abrir = (e) => { e.stopPropagation(); UI.abrirMenu({ ancora: s }, escadaDe(tom, { veterano: desde ? Math.floor((Date.now() - desde) / 864e5) : 0, streamer: horas, jogador: jogos }[tom])); };
      s.onclick = abrir; s.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(e); } };
    }
    box.append(s);
  }
  return box;
}

Object.assign(ICONES, {
  controle: '<path class="d" d="M7.5 7h9a5 5 0 0 1 4.9 4l.8 4.2a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-2.1 2.4a2.6 2.6 0 0 1-4.5-2.2l.8-4.2A5 5 0 0 1 7.5 7Z"/><path d="M7.5 7h9a5 5 0 0 1 4.9 4l.8 4.2a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-2.1 2.4a2.6 2.6 0 0 1-4.5-2.2l.8-4.2A5 5 0 0 1 7.5 7Z"/><path d="M7 10v3M5.5 11.5h3"/><path d="M15.5 11h.01M17.5 12.5h.01" stroke-width="2.4"/>',
  frasco: '<path class="d" d="M9 3h6v5.5l4.6 8.3A2.5 2.5 0 0 1 17.4 20.5H6.6a2.5 2.5 0 0 1-2.2-3.7L9 8.5Z"/><path d="M8 3h8M9 3v5.5l-4.6 8.3A2.5 2.5 0 0 0 6.6 20.5h10.8a2.5 2.5 0 0 0 2.2-3.7L15 8.5V3"/><path d="M6.5 14h11"/>',
});
