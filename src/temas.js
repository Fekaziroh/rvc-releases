'use strict';
// Temas que mudam as cores sozinhos, por cima das regras do Aero, Claro e Escuro:
// - "Acompanha o céu": o vidro pega a cor do céu da hora (azul claro de dia, pêssego no fim de tarde, azul-noite de noite);
// - "Automático": Claro de dia e Escuro à noite;
// - "Personalizado": destaque, painéis, texto e transparência escolhidos, com até 5 salvos.
// Com o fundo Céu, o vidro é "fosco" sem custo: uma cópia borrada do céu, feita junto com ele (ceu.js), vira o fundo dos painéis.

const VARS_VIVAS = ['--vidro', '--vidro-forte', '--vidro-campo', '--borda-vidro', '--brilho', '--sombra', '--texto', '--texto2', '--linha',
  '--acento', '--acento-escuro', '--acento-texto', '--btn-1', '--btn-2', '--btn-borda', '--btn-texto', '--gota-1', '--gota-2', '--selecao'];
const MAX_SALVOS = 5;
const PERS_PADRAO = { acento: '#1b8be0', painel: '#ffffff', texto: '#13283f', transp: 60, fosco: true, brilho: true };
const SALVOS_PADRAO = [
  { nome: 'Vidro claro', acento: '#1b8be0', painel: '#ffffff', texto: '#13283f', transp: 62, fosco: true, brilho: true },
  { nome: 'Vidro fumê', acento: '#5aaef0', painel: '#0c1220', texto: '#eef3fb', transp: 58, fosco: true, brilho: true },
];

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const corHex = (c, padrao) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : padrao);
/** Cor à mão: aplica enquanto arrasta (um quadro por vez, sem gravar) e grava ao soltar. */
function ligarCor(inp, aoMudar) {
  let q = 0, t = 0, gravada = inp.value;
  const gravar = () => { clearTimeout(t); cancelAnimationFrame(q); q = 0; if (inp.value === gravada) return; gravada = inp.value; aoMudar(inp.value, true); };
  // o "change" nem sempre chega (seletor fechado de outro jeito, app fechado com ele aberto): a cor escolhida ficava só
  // na tela e voltava para a anterior quando o app abria de novo. Parou de mexer, grava.
  inp.oninput = () => { if (!q) q = requestAnimationFrame(() => { q = 0; aoMudar(inp.value, false); }); clearTimeout(t); t = setTimeout(gravar, 700); };
  inp.onchange = gravar;
  inp.onblur = gravar;
}
/** Com o seletor de cor aberto, a caixa não pode ser refeita: o seletor fecha e a cor fica presa no primeiro clique. */
const corAberta = (box) => { const a = document.activeElement; return !!a && a.type === 'color' && !!box?.contains(a); };
const rgbStr = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${+a.toFixed(3)})`;
const mist = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const luzDe = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
const BRANCO = [255, 255, 255], PRETO = [0, 0, 0];

/** Paleta da hora (a mesma do céu); sem o céu carregado, de dia entre 6 h e 19 h. */
function paletaDaHora() {
  if (typeof CeuFundo !== 'undefined') return CeuFundo.paleta().P;
  const h = new Date().getHours();
  return { noite: h < 6 || h >= 19 ? 1 : 0 };
}

/** As variáveis do tema a partir de 4 cores: painel (com transparência), texto, destaque e se é escuro. */
function coresVivas({ painel, alfa, texto, acento, escuro, brilho = true, borda, luz }) {
  return {
    '--vidro': rgbStr(painel, alfa),
    '--vidro-forte': rgbStr(escuro ? mist(painel, BRANCO, .06) : painel, Math.min(.95, alfa + .28)),
    '--vidro-campo': rgbStr(escuro ? mist(painel, PRETO, .35) : painel, Math.min(.92, alfa + .18)),
    '--borda-vidro': borda || (brilho ? (escuro ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.78)') : rgbStr(texto, .1)),
    '--brilho': luz || (brilho ? (escuro ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.7)') : 'transparent'),
    '--sombra': escuro ? 'rgba(0,0,0,.45)' : rgbStr(mist(texto, acento, .3), .16),
    '--texto': rgbStr(texto), '--texto2': rgbStr(texto, .66), '--linha': rgbStr(texto, .12),
    '--acento': rgbStr(acento),
    '--acento-escuro': rgbStr(mist(acento, escuro ? BRANCO : PRETO, .3)),
    '--acento-texto': rgbStr(mist(acento, escuro ? BRANCO : PRETO, escuro ? .35 : .3)),
    '--btn-1': rgbStr(mist(acento, BRANCO, .35)), '--btn-2': rgbStr(acento), '--btn-borda': rgbStr(mist(acento, PRETO, .35)),
    '--btn-texto': luzDe(acento) > .62 ? '#10233a' : '#ffffff',
    '--gota-1': escuro ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.8)',
    '--gota-2': escuro ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.3)',
    '--selecao': escuro ? 'linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,.03))' : 'linear-gradient(180deg, rgba(255,255,255,.6), rgba(255,255,255,.2))',
  };
}

/** "Acompanha o céu": as cores saem da paleta do céu da hora, aos poucos. */
function coresDoCeu() {
  const P = paletaDaHora(), x = (c) => c.map((v) => v * 255);
  if (P.noite > .5) return { painel: mist(x(P.zen), [22, 32, 70], .5), alfa: .5, texto: [230, 236, 255], acento: [143, 180, 255], escuro: true };
  const dia = P.alto > .5;
  return { painel: mist(x(P.hor), BRANCO, .62), alfa: .44, texto: mist(x(P.zen), PRETO, .72),
    acento: dia ? [27, 139, 224] : mist(x(P.sol), [200, 80, 30], .55), escuro: false };
}
/** Tema "Cor": a interface tingida de uma cor só, em vidro com brilho. Texto e destaque saem da própria cor. */
function corDoTema() { return corHex(eu.temaCor, null) || (eu.cenario === 'cor' && corHex(eu.fundoCor, null)) || '#1a2446'; }
function hslDe([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function rgbDe(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
function coresCor() {
  const p = hexRgb(corDoTema()), escuro = luzDe(p) < .5, [h, s] = hslDe(p);
  // destaque: a mesma cor, mais viva e com a claridade certa para aparecer no painel
  const acento = rgbDe(h, Math.max(s, .55), escuro ? .66 : .42);
  const painel = escuro ? mist(p, BRANCO, .1) : mist(p, BRANCO, .62);
  // borda e brilho tirados da própria cor (o branco puro do Aero virava um contorno aceso em volta dos painéis)
  return { painel, alfa: escuro ? .55 : .5,
    texto: escuro ? [238, 242, 250] : mist(p, PRETO, .86), acento, escuro, brilho: true,
    borda: escuro ? rgbStr(mist(painel, BRANCO, .3), .22) : rgbStr(mist(painel, BRANCO, .45), .55),
    luz: escuro ? 'rgba(255,255,255,.07)' : rgbStr(mist(painel, BRANCO, .6), .45) };
}
function coresPers(t) {
  t ||= PERS_PADRAO;
  const texto = hexRgb(corHex(t.texto, PERS_PADRAO.texto));
  const transp = Math.min(90, Math.max(0, Number(t.transp) || 0));
  return { painel: hexRgb(corHex(t.painel, PERS_PADRAO.painel)), alfa: 1 - transp / 100, texto, acento: hexRgb(corHex(t.acento, PERS_PADRAO.acento)),
    escuro: luzDe(texto) > .55, brilho: t.brilho !== false };
}

/** Põe o tema na janela (chamado pela aplicarAparencia e a cada minuto pelo relógio). Devolve se a base mudou. */
function aplicarTema() {
  const raiz = document.documentElement, antes = raiz.dataset.tema;
  let base = eu.tema, v = null;
  if (eu.tema === 'automatico') base = paletaDaHora().noite > .5 ? 'escuro' : 'claro';
  else if (eu.tema === 'ceu') v = coresDoCeu();
  else if (eu.tema === 'pers') v = coresPers(eu.temaPers);
  else if (eu.tema === 'cor') v = coresCor();
  if (v) base = v.escuro ? 'escuro' : 'aero';
  const grafite = base === 'grafite'; // o escuro preto de antes: usa tudo do Escuro, menos as cores azul-petróleo
  if (grafite) base = 'escuro';
  if (!['aero', 'aqua', 'claro', 'escuro'].includes(base)) base = 'aero';
  raiz.dataset.tema = base;
  raiz.classList.toggle('grafite', grafite);
  raiz.classList.toggle('tema-vivo', !!v);
  raiz.classList.toggle('ceu-noite', (!!eu.ceu && paletaDaHora().noite > .5) || (!eu.ceu && eu.cenario === 'cor' && typeof corFundoEscura === 'function' && corFundoEscura())); // céu de noite no tema Claro: texto do início continua branco
  raiz.classList.toggle('vidro-fosco', !!v && (eu.tema === 'ceu' || eu.tema === 'cor' || eu.temaPers?.fosco !== false));
  const cores = v && coresVivas(v);
  for (const n of VARS_VIVAS) if (cores) raiz.style.setProperty(n, cores[n]); else raiz.style.removeProperty(n);
  if (!v && acentoSegueHora()) { // fundo Céu ou Pasto seguindo a hora: a cor de destaque acompanha o céu; o resto do tema fica como está
    const vivas = coresVivas({ painel: BRANCO, alfa: 1, texto: PRETO, acento: acentoDaHora(base === 'escuro'), escuro: base === 'escuro' });
    for (const n of VARS_ACENTO) raiz.style.setProperty(n, vivas[n]);
  }
  return antes !== base;
}
/** Destaque da hora: vem junto com o fundo Céu ou Pasto quando ele segue a hora do dia. */
const acentoSegueHora = () => (!!eu.ceu || eu.cenario === 'colina') && eu.horaDia !== false;
const VARS_ACENTO = ['--acento', '--acento-escuro', '--acento-texto', '--btn-1', '--btn-2', '--btn-borda', '--btn-texto'];
/** Destaque da hora: âmbar no amanhecer, azul de dia, coral no pôr do sol, azul-violeta à noite (sai da mesma paleta do céu). */
function acentoDaHora(escuro) {
  const P = paletaDaHora(), x = (c) => c.map((v) => v * 255);
  const dia = escuro ? [79, 193, 227] : [26, 132, 234];
  const quente = P.sol ? mist(mist(x(P.sol), [225, 120, 30], .5), PRETO, escuro ? 0 : .12) : [224, 142, 11];
  const noite = escuro ? [140, 160, 255] : [92, 104, 220];
  let c = mist(quente, dia, Math.min(1, Math.max(0, P.alto ?? 1)));
  c = mist(c, noite, Math.min(1, Math.max(0, P.noite || 0)));
  return c;
}
/** A cada minuto: os temas que dependem da hora mudam sozinhos. */
function temaDaHora() {
  if (eu.tema !== 'ceu' && eu.tema !== 'automatico') { if (eu.ceu || acentoSegueHora()) aplicarTema(); return; }
  if (aplicarTema()) aplicarAparencia(); // virou dia/noite: ícone, céu e o resto acompanham
}

// ------------------------------------------------------------ editor do Personalizado (em Aparência)
function renderTemaCor() {
  const box = $('tema-cor-cores');
  if (!box) return;
  $('grp-tema-cor').classList.toggle('oculto', eu.tema !== 'cor');
  if (eu.tema !== 'cor') return;
  if (corAberta(box)) return;
  const atual = corDoTema(), mudar = (c, fim = true) => { eu.temaCor = c; if (fim) { aplicarAparencia(); salvarPerfil().catch(() => {}); } else aplicarTema(); };
  box.replaceChildren();
  for (const [nome, c] of CORES_FUNDO) {
    const b = el('button', 'grad-am' + (atual === c ? ' sel' : '')); b.type = 'button';
    b.style.background = 'linear-gradient(180deg, color-mix(in srgb, ' + c + ' 55%, #fff), ' + c + ')'; b.dataset.dica = nome; b.setAttribute('aria-label', nome);
    b.onclick = () => { mudar(c); renderTemaCor(); };
    box.append(b);
  }
  const livre = el('span', 'grad-livre'), inp = el('input'); inp.type = 'color'; inp.value = atual; inp.setAttribute('aria-label', 'Cor');
  ligarCor(inp, (c, fim) => { mudar(c, fim); for (const x of box.querySelectorAll('.grad-am')) x.classList.remove('sel'); });
  livre.classList.toggle('sel', !CORES_FUNDO.some(([, c]) => c === atual));
  livre.append(inp); box.append(livre);
}
function renderPers() {
  renderTemaCor();
  const box = $('grp-pers');
  if (!box) return;
  box.classList.toggle('oculto', eu.tema !== 'pers');
  if (eu.tema !== 'pers') return;
  const t = eu.temaPers = { ...PERS_PADRAO, ...(eu.temaPers || {}) };
  eu.temasSalvos ??= SALVOS_PADRAO.map((s) => ({ ...s }));
  $('pers-acento').value = corHex(t.acento, PERS_PADRAO.acento);
  $('pers-painel').value = corHex(t.painel, PERS_PADRAO.painel);
  $('pers-texto').value = corHex(t.texto, PERS_PADRAO.texto);
  $('pers-transp').value = t.transp;
  chave($('pers-sw-fosco'), t.fosco !== false);
  chave($('pers-sw-brilho'), t.brilho !== false);
  const salvos = $('pers-salvos');
  salvos.replaceChildren();
  for (const [i, s] of (eu.temasSalvos || []).entries()) {
    const b = el('button', 'pers-salvo'); b.type = 'button';
    b.dataset.dica = s.nome || `Salvo ${i + 1}`; b.setAttribute('aria-label', b.dataset.dica);
    b.style.background = `linear-gradient(135deg, ${corHex(s.painel, '#ffffff')} 0 55%, ${corHex(s.acento, '#1b8be0')} 55%)`;
    b.onclick = () => { eu.temaPers = { ...PERS_PADRAO, ...s }; delete eu.temaPers.nome; mudouPers(); };
    b.oncontextmenu = (e) => {
      e.preventDefault();
      UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ texto: 'Remover', icone: icone('lixo'), perigo: true, acao: () => { eu.temasSalvos.splice(i, 1); salvarEmBreve(); renderPers(); } }]);
    };
    salvos.append(b);
  }
  if ((eu.temasSalvos || []).length < MAX_SALVOS) {
    const mais = el('button', 'pers-salvo novo'); mais.type = 'button';
    mais.dataset.dica = 'Salvar estas cores'; mais.setAttribute('aria-label', mais.dataset.dica);
    mais.append(icone('mais'));
    mais.onclick = () => {
      const { acento, painel, texto, transp, fosco, brilho } = eu.temaPers;
      (eu.temasSalvos ||= []).push({ acento, painel, texto, transp, fosco, brilho });
      salvarEmBreve(); renderPers();
    };
    salvos.append(mais);
  }
}
function mudouPers() { aplicarAparencia(); salvarEmBreve(); renderPers(); }
function ligarEditorPers() {
  for (const [id, campo] of [['pers-acento', 'acento'], ['pers-painel', 'painel'], ['pers-texto', 'texto']]) {
    $(id).addEventListener('input', (e) => { eu.temaPers[campo] = e.target.value; aplicarTema(); salvarEmBreve(); });
    $(id).addEventListener('change', () => aplicarAparencia());
  }
  $('pers-transp').addEventListener('input', (e) => { eu.temaPers.transp = Number(e.target.value); aplicarTema(); salvarEmBreve(); });
  $('pers-sw-fosco').onclick = () => { eu.temaPers.fosco = eu.temaPers.fosco === false; mudouPers(); };
  $('pers-sw-brilho').onclick = () => { eu.temaPers.brilho = eu.temaPers.brilho === false; mudouPers(); };
}

// ------------------------------------------------------------ gradientes: nome e perfil (vão para os amigos) e fundo do app
const GRADS = [
  ['Aero', ['#1b8be0', '#46b52a']], ['Fogo', ['#c0392b', '#ff9a3c']], ['Arco-íris', ['#ff5a5a', '#f5c63c', '#1b8be0']], ['Gelo', ['#6fc3ff', '#1b5fae']],
  ['Ouro', ['#b8860b', '#ffd76a', '#b8860b']], ['Lilás', ['#8b6cf0', '#e05aa0']], ['Mar', ['#12a4c8', '#0d5fae']], ['Rosa', ['#ff9ac8', '#e0457a']], ['Folha', ['#7fd36b', '#2d8a14']],
];
const FUNDOS_GRAD = [
  ['Aero', ['#5fb4f0', '#c9ecff', '#e9fbe9'], 160], ['Aqua', ['#0fb4c9', '#8ff0e0', '#e6fffb'], 170], ['Pôr do sol', ['#3b4d8f', '#ff9e5e', '#ffd29a'], 175],
  ['Ametista', ['#4b2a8a', '#b38bff', '#ffd6f2'], 150], ['Folha', ['#2d8a14', '#9be07a', '#f2ffe0'], 165], ['Noite', ['#060a18', '#1d2a4c', '#3b4d8f'], 180], ['Chiclete', ['#ff7eb3', '#ffd1e8', '#c9f0ff'], 135],
];
/** 2 ou 3 cores "#rrggbb" (o que vem de outro PC passa por aqui). */
function gradValido(a) {
  return Array.isArray(a) && a.length >= 2 && a.length <= 3 && a.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? a.map((c) => c.toLowerCase()) : null;
}
const gradCss = (a, ang = 90) => `linear-gradient(${ang}deg, ${a.join(', ')})`;
// Degradê do nome: até 5 cores, ângulo e estilo. Pela rede vai "gn" com até 3 cores (versões antigas entendem)
// e "gnx" com o resto: { c: todas as cores (se forem mais de 3), a: ângulo (se não for 90), e: 'f' faixas | 'r' repetido }.
const gradNomeValido = (a) => Array.isArray(a) && a.length >= 2 && a.length <= 5 && a.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? a.map((c) => c.toLowerCase()) : null;
const angValido = (a) => Number.isFinite(a) && a >= 0 && a <= 360 ? Math.round(a) : 90;
const ESTILOS_GRAD = [['', 'Suave'], ['f', 'Faixas'], ['r', 'Repetido']];
function gnxValido(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = {}, c = gradNomeValido(x.c), a = angValido(x.a), e = ESTILOS_GRAD.some(([k]) => k && k === x.e) ? x.e : '';
  if (c && c.length > 3) o.c = c;
  if (a !== 90) o.a = a;
  if (e) o.e = e;
  return Object.keys(o).length ? o : null;
}
/** As 3 cores que vão no "gn": primeira, do meio e última. */
const gradCompat = (c) => (c.length <= 3 ? c : [c[0], c[Math.floor(c.length / 2)], c.at(-1)]);
/** O meu degradê do nome como vai pela rede. */
function meuGnx() { const c = gradNomeValido(eu.gradNome); return c ? gnxValido({ c, a: eu.gradNomeAng, e: eu.gradNomeEstilo }) : null; }
/** O CSS do degradê do nome: cores, ângulo e estilo. */
function gradNomeCss(cores, ang = 90, est = '') {
  if (est === 'f') { const n = cores.length; return `linear-gradient(${ang}deg, ${cores.map((c, i) => `${c} ${(i * 100 / n).toFixed(1)}% ${((i + 1) * 100 / n).toFixed(1)}%`).join(', ')})`; }
  if (est === 'r') { const ida = [...cores, ...cores.slice(0, -1).reverse()]; return `repeating-linear-gradient(${ang}deg, ${ida.map((c, i) => `${c} ${(i * .55).toFixed(2)}em`).join(', ')})`; }
  return gradCss(cores, ang);
}
function gradsDe(p) {
  if (!p) return {};
  if (p.eu || p.id === eu.id) { const c = gradNomeValido(eu.gradNome); return { gn: c, gnx: c ? { c, a: angValido(eu.gradNomeAng), e: eu.gradNomeEstilo || '' } : null, gp: gradValido(eu.gradPerfil) }; }
  if (eu.calmo) return {}; // modo calmo: sem os gradientes dos outros
  const o = st.presenca.get(p.id) || eu.conhecidos?.[p.id] || {};
  const gn = gradValido(o.gn || p.gn), x = gn ? gnxValido(o.gnx || p.gnx) : null;
  return { gn: x?.c || gn, gnx: gn ? { c: x?.c || gn, a: x?.a ?? 90, e: x?.e || '' } : null, gp: gradValido(o.gp || p.gp) };
}
/** Nome com gradiente (se a pessoa escolheu um). */
function pintarNome(e, p, noServidor = false) {
  const { gn: g, gnx } = gradsDe(p);
  e.classList.toggle('nome-grad', !!g);
  // no servidor, sem cor escolhida no nome, vale a cor do cargo mais alto
  if (noServidor) e.style.color = (!g && corDoCargo(p.eu ? eu.id : p.id)) || '';
  if (g) e.style.setProperty('--gn', gradNomeCss(gnx.c, gnx.a, gnx.e)); else e.style.removeProperty('--gn');
  const fonte = FONTES_NOME.find(([k]) => k && k === extrasDe(p).fn);
  e.style.fontFamily = fonte ? fonte[2] : '';
  e.style.fontSynthesis = fonte ? 'none' : ''; // Impact e cia. não têm negrito: o falso borrava diferente no claro e no escuro
  // contorno e sombra: drop-shadow segue o desenho das letras (funciona também com o gradiente, que é fundo recortado no texto)
  const { nct, nsb } = extrasDe(p), fx = [];
  if (nct) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) fx.push(`drop-shadow(${x}px ${y}px 0 ${nct})`);
  if (nsb) fx.push(`drop-shadow(1px 2px 2px ${nsb})`);
  e.style.filter = fx.join(' ');
  e.classList.toggle('nome-fx', fx.length > 0);
  return e;
}
/** Fundo do app em gradiente (Aparência > Fundo > Gradiente). */
function aplicarFundoGrad() {
  if (eu.fundoGrad === true && !eu.gradFundo) eu.gradFundo = { cores: [...FUNDOS_GRAD[0][1]], ang: FUNDOS_GRAD[0][2] };
  const g = eu.gradFundo, raiz = document.documentElement, on = !eu.ceu && !eu.cenario && eu.fundoGrad === true && gradValido(g?.cores);
  raiz.classList.toggle('fundo-grad', !!on);
  if (on) raiz.style.setProperty('--fundo-grad', `linear-gradient(${Number.isFinite(Number(g.ang)) ? Number(g.ang) : 160}deg, ${g.cores[0]}, ${g.cores[1]} 55%, ${g.cores[2] || g.cores[1]})`);
  else raiz.style.removeProperty('--fundo-grad');
}
/** Os escolhedores: amostras prontas + "Nenhum" + cores à mão. */
function escolhedorGrad(box, atual, aoEscolher, comNenhum = true) {
  if (corAberta(box)) return;
  box.replaceChildren();
  const marcar = (alvo) => { for (const x of box.querySelectorAll('.grad-am')) x.classList.toggle('sel', x === alvo); };
  if (comNenhum) {
    const n = el('button', 'grad-am nenhum' + (!atual ? ' sel' : ''), ''); n.type = 'button'; n.dataset.dica = 'Nenhum'; n.setAttribute('aria-label', 'Nenhum');
    n.onclick = () => { marcar(n); aoEscolher(null); }; box.append(n);
  }
  for (const [nome, cores] of GRADS) {
    const b = el('button', 'grad-am' + (atual && atual.join() === cores.join() ? ' sel' : '')); b.type = 'button';
    b.style.background = gradCss(cores, 135); b.dataset.dica = nome; b.setAttribute('aria-label', nome);
    b.onclick = () => { marcar(b); aoEscolher(cores); }; box.append(b);
  }
  const livre = el('span', 'grad-livre');
  const c1 = el('input'), c2 = el('input');
  for (const [c, v] of [[c1, atual?.[0] || '#1b8be0'], [c2, atual?.at(-1) || '#46b52a']]) { c.type = 'color'; c.value = v; c.setAttribute('aria-label', 'Cor'); ligarCor(c, (_, fim) => { marcar(null); aoEscolher([c1.value, c2.value], fim); }); livre.append(c); }
  box.append(livre);
}
/** Uma cor só (contorno e sombra do nome): "Nenhum", algumas prontas e a cor à mão. */
const CORES_FX = [['Preto', '#000000'], ['Branco', '#ffffff'], ['Azul', '#1b8be0'], ['Verde', '#2d8a14'], ['Rosa', '#e0457a'], ['Ouro', '#ffd76a']];
function escolhedorCor(box, atual, aoEscolher, livrePadrao) {
  if (!box || corAberta(box)) return;
  box.replaceChildren();
  const marcar = (alvo) => { for (const x of box.querySelectorAll('.grad-am')) x.classList.toggle('sel', x === alvo); livre.classList.toggle('sel', !alvo && !!atual); };
  const n = el('button', 'grad-am nenhum' + (!atual ? ' sel' : '')); n.type = 'button'; n.dataset.dica = 'Nenhum'; n.setAttribute('aria-label', 'Nenhum');
  n.onclick = () => { atual = null; marcar(n); aoEscolher(null, true); };
  box.append(n);
  for (const [nome, c] of CORES_FX) {
    const b = el('button', 'grad-am' + (atual === c ? ' sel' : '')); b.type = 'button';
    b.style.background = c; b.dataset.dica = nome; b.setAttribute('aria-label', nome);
    b.onclick = () => { atual = c; marcar(b); aoEscolher(c, true); };
    box.append(b);
  }
  const livre = el('span', 'grad-livre' + (atual && !CORES_FX.some(([, c]) => c === atual) ? ' sel' : ''));
  const inp = el('input'); inp.type = 'color'; inp.value = atual || livrePadrao; inp.setAttribute('aria-label', 'Cor');
  ligarCor(inp, (c, fim) => { atual = c; marcar(null); livre.classList.add('sel'); aoEscolher(c, fim); });
  livre.append(inp); box.append(livre);
}
/** Degradês prontos do nome: [nome, cores, ângulo, estilo]. */
const GRADS_NOME = [...GRADS.map(([n, c]) => [n, c, 90, '']),
  ['Aurora', ['#2bd2ff', '#2bff88', '#a65cff', '#2bd2ff'], 90, ''], ['Pôr do sol', ['#ff5f6d', '#ffc371', '#ff9a8b', '#7b4397'], 90, ''],
  ['Neon', ['#ff3cac', '#784ba0', '#2b86c5'], 120, ''], ['Cromo', ['#8e9eab', '#ffffff', '#6d7b86', '#eef2f3'], 180, ''],
  ['Lava', ['#ffb347', '#ff3d00', '#8b0000', '#ff7a00', '#ffd27f'], 75, ''], ['Bandeira', ['#1b8be0', '#ffd76a', '#2d8a14'], 90, 'f'],
  ['Doce', ['#ff9ac8', '#ffffff', '#7fd8ff'], 45, 'r'], ['Oceano', ['#00c6ff', '#0072ff', '#00e5c0', '#0040a0'], 135, ''],
];
/** Escolhedor do degradê do nome: prontos, depois cores (2 a 5), ângulo e estilo. */
function escolhedorGradNome(box, forcar = false) {
  const foco = box?.contains(document.activeElement) && document.activeElement.classList.contains('grad-ang');
  if (!box || corAberta(box) || (foco && !forcar)) return; // arrastando o ângulo: refazer a caixa soltaria o controle
  box.replaceChildren();
  const atual = gradNomeValido(eu.gradNome), ang = angValido(eu.gradNomeAng), est = eu.gradNomeEstilo || '';
  const igual = (c, a, e) => atual && atual.join() === c.join() && ang === a && est === e;
  const aplicar = (c, a, e, fim = true) => { eu.gradNome = c; eu.gradNomeAng = a; eu.gradNomeEstilo = e; mudouGrad(fim); if (fim) renderGradNome(true); };
  const n = el('button', 'grad-am nenhum' + (!atual ? ' sel' : '')); n.type = 'button'; n.dataset.dica = 'Nenhum'; n.setAttribute('aria-label', 'Nenhum');
  n.onclick = () => aplicar(null, 90, '');
  box.append(n);
  for (const [nome, cores, a, e] of GRADS_NOME) {
    const b = el('button', 'grad-am' + (igual(cores, a, e) ? ' sel' : '')); b.type = 'button';
    b.style.background = gradNomeCss(cores, a === 90 ? 135 : a, e); b.dataset.dica = nome; b.setAttribute('aria-label', nome);
    b.onclick = () => aplicar([...cores], a, e);
    box.append(b);
  }
  const ed = el('div', 'grad-editor');
  const cores = atual ? [...atual] : ['#1b8be0', '#46b52a'];
  const linhaCores = el('span', 'grad-livre' + (atual && !GRADS_NOME.some(([, c, a, e]) => igual(c, a, e)) ? ' sel' : ''));
  cores.forEach((v, i) => {
    const c = el('input'); c.type = 'color'; c.value = v; c.setAttribute('aria-label', 'Cor ' + (i + 1));
    ligarCor(c, (v, fim) => { cores[i] = v; aplicar([...cores], ang, est, fim); });
    linhaCores.append(c);
  });
  if (cores.length < 5) { const mais = botaoIcone('mais', 'Mais uma cor'); mais.classList.add('grad-mais'); mais.onclick = () => aplicar([...cores, cores.at(-1)], ang, est); linhaCores.append(mais); }
  if (cores.length > 2) { const menos = botaoIcone('menos', 'Tirar a última cor'); menos.classList.add('grad-mais'); menos.onclick = () => aplicar(cores.slice(0, -1), ang, est); linhaCores.append(menos); }
  ed.append(linhaCores);
  // ângulo: a seta gira junto
  const la = el('label', 'grad-ang-linha'), seta = el('span', 'grad-seta'), val = el('span', 'grad-ang-val', ang + '°');
  seta.style.rotate = (ang - 90) + 'deg';
  const r = el('input', 'grad-ang'); r.type = 'range'; r.min = 0; r.max = 360; r.step = 5; r.value = ang; r.setAttribute('aria-label', 'Ângulo');
  r.oninput = () => { const a = +r.value; val.textContent = a + '°'; seta.style.rotate = (a - 90) + 'deg'; aplicar([...cores], a, est, false); };
  r.onchange = () => aplicar([...cores], +r.value, est);
  la.append(seta, r, val);
  if (foco) queueMicrotask(() => r.focus());
  ed.append(la);
  const seg = el('div', 'segmentos grad-estilo');
  for (const [k, nome] of ESTILOS_GRAD) {
    const b = el('button', 'segmento' + (est === k ? ' sel' : ''), nome); b.type = 'button';
    b.onclick = () => aplicar([...cores], ang, k);
    seg.append(b);
  }
  ed.append(seg);
  ed.classList.toggle('desligado', !atual);
  box.append(ed);
}
const renderGradNome = (forcar) => escolhedorGradNome($('grad-nome'), forcar);
function renderEfeitosNome() {
  escolhedorCor($('cfg-nome-contorno'), corFxValida(eu.nomeContorno), (c, fim) => { eu.nomeContorno = c; mudouGrad(fim); }, '#000000');
  escolhedorCor($('cfg-nome-sombra'), corFxValida(eu.nomeSombra), (c, fim) => { eu.nomeSombra = c; mudouGrad(fim); }, '#000000');
}
function renderGradientes() {
  renderEfeitosNome();
  if (!$('grad-nome')) return;
  renderGradNome();
  escolhedorGrad($('grad-perfil'), gradValido(eu.gradPerfil), (g, fim) => { eu.gradPerfil = g; mudouGrad(fim); });
}
function mudouGrad(fim = true) {
  if (fim !== false) { salvarEmBreve(); anunciar(); }
  if (typeof renderPrevia === 'function') renderPrevia();
  render();
}
function renderFundoGrad() {
  const box = $('fundo-grad-cores');
  if (!box) return;
  const on = !eu.ceu && !eu.cenario && eu.fundoGrad === true;
  $('linha-fundo-grad').classList.toggle('oculto', !on);
  if (!on) return;
  if (!gradValido(eu.gradFundo?.cores)) eu.gradFundo = { cores: [...FUNDOS_GRAD[0][1]], ang: FUNDOS_GRAD[0][2] }; // perfil estragado não derruba a Aparência
  const g = eu.gradFundo;
  box.replaceChildren();
  for (const [nome, cores, ang] of FUNDOS_GRAD) {
    const b = el('button', 'grad-am' + (g.cores.join() === cores.join() ? ' sel' : '')); b.type = 'button';
    b.style.background = gradCss(cores, ang); b.dataset.dica = nome; b.setAttribute('aria-label', nome);
    b.onclick = () => { eu.gradFundo = { cores: [...cores], ang }; aplicarFundoGrad(); salvarEmBreve(); renderFundoGrad(); };
    box.append(b);
  }
  const livre = el('span', 'grad-livre');
  g.cores.forEach((v, i) => { const c = el('input'); c.type = 'color'; c.value = v; c.setAttribute('aria-label', 'Cor ' + (i + 1)); ligarCor(c, (v, fim) => { g.cores[i] = v; aplicarFundoGrad(); if (fim) salvarEmBreve(); }); livre.append(c); });
  const ang = el('input'); ang.type = 'range'; ang.min = 0; ang.max = 360; ang.value = g.ang; ang.setAttribute('aria-label', 'Ângulo'); ang.oninput = () => { g.ang = Number(ang.value); aplicarFundoGrad(); salvarEmBreve(); };
  livre.append(ang);
  box.append(livre);
}
