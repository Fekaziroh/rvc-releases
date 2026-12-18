'use strict';
// Colunas recolhíveis (com os "trilhos" que aparecem no lugar delas) e quem já passou pelo grupo (offline).

Object.assign(ICONES, {
  setaCima: '<path d="M6 15l6-6 6 6"/>',
  setaBaixo: '<path d="m6 9 6 6 6-6"/>',
  setaDir: '<path d="m9 18 6-6-6-6"/>',
  setaEsq: '<path d="m15 18-6-6 6-6"/>',
});

// ------------------------------------------------------------ barra de título própria (no lugar da do Windows)
// Uma no topo da janela e outra dentro das Configurações (que cobrem a janela inteira e deixam o resto inativo).
const BARRA_SVG = {
  min: '<path d="M1 5.5h9"/>',
  max: '<rect x="1.5" y="1.5" width="8" height="8" rx="1"/>',
  restaurar: '<rect x="1.5" y="3.5" width="6" height="6" rx="1"/><path d="M3.5 3.5V2.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-1"/>',
  fechar: '<path d="M1.5 1.5l8 8M9.5 1.5l-8 8"/>',
};
const barras = [];
function montarBarra(onde) {
  const b = el('header', 'barra-titulo');
  b.dataset.tauriDragRegion = '';
  const img = el('img', 'barra-icone'); img.alt = ''; img.dataset.tauriDragRegion = '';
  const nome = el('span', 'barra-nome', document.title); nome.dataset.tauriDragRegion = '';
  const espaco = el('span', 'barra-espaco'); espaco.dataset.tauriDragRegion = '';
  const botao = (tipo, titulo, acao) => {
    const x = el('button', 'jan' + (tipo === 'fechar' ? ' jan-fechar' : '')); x.type = 'button';
    x.title = titulo; x.setAttribute('aria-label', titulo); x.dataset.tipo = tipo;
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 11 11');
    s.innerHTML = BARRA_SVG[tipo]; x.append(s);
    // Fechar e minimizar somem com a janela embaixo do mouse; o WebView não percebe o mouse saindo e o hover
    // (vermelho no X) ficava preso ao voltar pela bandeja. Apaga o hover até o mouse mexer de novo em cima dele.
    x.onclick = () => { x.classList.add('apagado'); acao(); };
    x.addEventListener('pointermove', () => x.classList.remove('apagado'));
    return x;
  };
  const jan = () => T.window.getCurrentWindow();
  b.append(img, nome, espaco,
    botao('min', 'Minimizar', () => jan().minimize()),
    botao('max', 'Maximizar', () => jan().toggleMaximize()),
    botao('fechar', 'Fechar', () => jan().close()));
  onde.prepend(b);
  barras.push(b);
  return b;
}
async function atualizarBarras() {
  const max = await T.window.getCurrentWindow().isMaximized().catch(() => false);
  for (const b of barras) {
    b.querySelector('.barra-icone').src = `img/rvc-${iconeAtual()}-128.png`;
    const m = b.querySelector('[data-tipo="max"], [data-tipo="restaurar"]');
    const tipo = max ? 'restaurar' : 'max';
    if (m.dataset.tipo !== tipo) { m.dataset.tipo = tipo; m.firstChild.innerHTML = BARRA_SVG[tipo]; m.title = max ? 'Restaurar' : 'Maximizar'; m.setAttribute('aria-label', m.title); }
  }
  document.documentElement.classList.toggle('maximizada', max);
}
function ligarBarra() {
  T.window.getCurrentWindow().title().then((t) => { document.title = t; for (const b of barras) b.querySelector('.barra-nome').textContent = t; }).catch(() => {});
  montarBarra(document.body);
  montarBarra($('dlg-config'));
  montarBarra($('dlg-servidor')); // tela cheia: sem a barra, sumiam fechar, minimizar e arrastar
  atualizarBarras();
  T.window.getCurrentWindow().onResized(() => atualizarBarras()).catch(() => {});
}

// ------------------------------------------------------------ colunas
const COLUNAS = ['salas', 'meio', 'online'];
function colunasValidas(c) {
  const o = c && typeof c === 'object' ? c : {};
  return Object.fromEntries(COLUNAS.map((k) => [k, !!o[k]]));
}

/** O meio tem conteúdo: uma sala, uma conversa privada ou o chat de uma sala. */
/** Servidor da chamada em que estou (canal do Geral ou chamada privada: o Geral). */
const servidorDaChamada = () => st.salaSrv || 'geral';
/** Estou vendo outro servidor que não o da chamada? Então o chat e a live dela não aparecem no meio. */
const chamadaEmOutroServidor = () => !!(st.sala && !st.privada && servidorDaChamada() !== st.srv);
const meioTemConteudo = () => !!((st.sala && !chamadaEmOutroServidor()) || st.dm || st.verSala);
/** Meio recolhido? Fora de sala ele fica fechado (o canal já está na esquerda) e abre sozinho ao entrar num canal
 *  ou abrir uma conversa. Ao sair, fecha de novo, a não ser que você tenha aberto na mão. */
function meioRecolhido() {
  const ctx = meioTemConteudo();
  if (ctx !== st._meioCtx) { if (!ctx) st.meioFechado = false; st._meioCtx = ctx; }
  return ctx ? !!st.meioFechado : true; // sem sala nem conversa o meio não abre (pedido do dono: o meio é o chat e a live)
}

/** Aplica o que está recolhido. */
function aplicarColunas() {
  const app = document.querySelector('.app');
  const c = eu.colunas;
  app.classList.toggle('sr', c.salas);
  app.classList.toggle('or', c.online);
  // janela estreita: a da direita fica em trilho para o meio caber; abrir faz ela aparecer por cima do meio
  app.classList.toggle('online-solta', estreita.matches && !!st.onlineSolta);
  const meio = meioRecolhido();
  app.classList.toggle('mr', meio);
  $('palco').inert = meio;
  aplicarDivisaoSalas();
}

function alternarColuna(k) {
  if (k === 'meio') { if (meioTemConteudo()) st.meioFechado = !st.meioFechado; }
  else if (k === 'online' && estreita.matches) st.onlineSolta = !st.onlineSolta; // não mexe no que fica salvo para a janela larga
  else { eu.colunas[k] = !eu.colunas[k]; salvarEmBreve(); }
  aplicarColunas();
  renderTrilhos();
  UI.esconderDica?.();
  if (k === 'meio' && janelaAtiva()) { const id = convVisivel(); if (id) marcarVistas(id); }
}

function ligarColunas() {
  $('btn-recolher-salas').replaceChildren(icone('setaEsq'));
  $('btn-recolher-online').replaceChildren(icone('setaDir'));
  $('btn-recolher-salas').onclick = () => alternarColuna('salas');
  $('btn-recolher-online').onclick = () => alternarColuna('online');
  ligarArrastoColuna($('coluna-salas'), 'salas', -1);
  ligarArrastoColuna($('coluna-online'), 'online', 1);
  aplicarColunas();
}

/** Puxar a coluna pela beira de dentro: ela acompanha o mouse com resistência (elástico); passou de ~70 px,
 *  recolhe (ou abre, se estava recolhida); senão volta com uma mola. lado: -1 a da esquerda, 1 a da direita. */
function ligarArrastoColuna(col, k, lado) {
  const alca = el('div', 'alca-coluna ' + (lado < 0 ? 'dir' : 'esq'));
  alca.setAttribute('aria-hidden', 'true');
  col.append(alca);
  alca.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    alca.setPointerCapture(e.pointerId);
    const solta = k === 'online' && estreita.matches; // janela estreita: abre por cima, sem mexer na grade
    const x0 = e.clientX, recolhida = solta ? !st.onlineSolta : !!eu.colunas[k];
    // fechar: puxa para a borda da janela; abrir: puxa para dentro
    const sentido = recolhida ? -lado : lado;
    let dx = 0;
    col.classList.add('arrastando');
    // a coluna continua presa na borda da janela: só a largura segue o mouse (antes ela inteira se soltava e andava)
    const app = col.parentElement, faixas = getComputedStyle(app).gridTemplateColumns.split(' ');
    const i = k === 'salas' ? 0 : faixas.length - 1, w0 = parseFloat(faixas[i]);
    app.style.transition = 'none';
    const mover = (ev) => {
      const bruto = (ev.clientX - x0) * sentido;                  // >0 = no sentido certo
      dx = bruto > 0 ? bruto : bruto * 0.25;                     // contra o sentido: quase não anda
      const elastico = dx <= 180 ? dx : 180 + Math.sqrt(dx - 180) * 4;
      alca.classList.toggle('pronta', dx > 70);
      if (solta) return;
      const w = Math.max(48, w0 + (recolhida ? elastico : -elastico));
      app.style.gridTemplateColumns = faixas.map((f, j) => (j === i ? w.toFixed(1) + 'px' : j === 1 ? 'minmax(0, 1fr)' : f)).join(' ');
      alca.classList.toggle('pronta', dx > 70);
    };
    let fim = false;
    const soltar = () => {
      if (fim) return; fim = true;
      alca.removeEventListener('pointermove', mover); alca.removeEventListener('pointerup', soltar); alca.removeEventListener('pointercancel', soltar); alca.removeEventListener('lostpointercapture', soltar);
      col.classList.remove('arrastando'); alca.classList.remove('pronta');
      const vai = dx > 70;
      if (vai) { som(recolhida ? 'abrir' : 'fechar'); alternarColuna(k); }
      // sem o tamanho na mão, a grade anima sozinha até o tamanho certo (aberta, recolhida ou de volta)
      app.style.transition = ''; app.style.gridTemplateColumns = '';
    };
    alca.addEventListener('pointermove', mover); alca.addEventListener('pointerup', soltar); alca.addEventListener('pointercancel', soltar); alca.addEventListener('lostpointercapture', soltar);
  });
}

/** "Chat 1" vira "C1"; "Valorant" vira "VA"; "Jogo da noite" vira "JN". */
function botaoTrilho(cls, nomeIcone, titulo, acao) {
  const b = el('button', cls);
  b.type = 'button';
  if (nomeIcone) b.append(icone(nomeIcone));
  b.title = titulo; b.setAttribute('aria-label', titulo);
  b.onclick = acao;
  return b;
}

// janela estreita (até 980 px): a coluna de online aparece como trilho, mesmo sem estar recolhida
const estreita = matchMedia('(max-width: 980px)');
estreita.addEventListener('change', () => { st.onlineSolta = false; aplicarColunas(); renderTrilhos(); });
// a coluna solta fica aberta até a pessoa fechar pela seta dela (clicar no meio não fecha)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !st.onlineSolta || e.defaultPrevented || e.target.closest?.('input, textarea, [contenteditable="true"]') || document.querySelector('dialog[open], .menu-app:not(.oculto), #cartao-perfil:not(.oculto)')) return;
  st.onlineSolta = false; aplicarColunas(); renderTrilhos();
});
function renderTrilhos() {
  if (eu.colunas.salas) renderTrilhoSalas();
  if (eu.colunas.online || estreita.matches) renderTrilhoPessoas();
}

function renderTrilhoSalas() {
  const box = $('trilho-salas');
  const salas = salasVisiveis();
  const falandoEu = st.medidores.get('eu')?.falando && !st.mudo;
  const chave = JSON.stringify([grupoAtual().nome, grupoAtual().fotoId, !!grupoAtual().foto, st.srv, st.sala, st.privada, st.salaNome, st.mudo, st.surdo, !!st.mic, transmitindo(), statusAtual(), eu.nome, eu.cor, eu.fotoId, falandoEu,
    salas.map((s) => [s.id, s.nome, s.membros.map((m) => m.id + (m.fotoId || '')), s.membros.some((m) => m.transmitindo)]), typeof chaveConversasTrilho === 'function' ? chaveConversasTrilho() : '']);
  if (box._chave === chave) return;
  box._chave = chave;
  const itens = [];
  const foto = $('grupo-foto').cloneNode(true);
  foto.removeAttribute('id');
  foto.title = grupoAtual().nome;
  itens.push(foto, botaoTrilho('seta-trilho', 'setaDir', 'Abrir', () => alternarColuna('salas')), el('span', 'sep'));
  for (const s of salas) {
    const b = botaoTrilho('t-sala' + (s.id === st.sala ? ' atual' : ''), null, s.membros.length ? `${s.nome} · ${s.membros.map((m) => m.nome).join(', ')}` : s.nome,
      () => (s.id === st.sala ? null : entrarSala(s.id, s.nome)));
    b.dataset.sala = s.id; b._sala = s;
    // o mesmo orbe da lista aberta, com o nome embaixo; com gente, as fotos de quem está lá (antes: só "C1")
    b.classList.toggle('ocupada', s.membros.length > 0);
    const orbe = el('span', 't-orbe'); orbe.append(icone('altoFalante'));
    if (s.membros.some((m) => m.transmitindo)) orbe.append(el('span', 'vivo-pt'));
    b.append(orbe, el('span', 't-nome', s.nome));
    if (s.membros.length) {
      const fotos = el('span', 't-fotos');
      for (const m of s.membros.slice(0, 3)) fotos.append(avatar(m, 'mini'));
      if (s.membros.length > 3) fotos.append(el('span', 'mais', '+' + (s.membros.length - 3)));
      b.append(fotos);
    }
    itens.push(b);
  }
  if (typeof itensConversasTrilho === 'function') {
    const conv = itensConversasTrilho();
    if (conv.length) itens.push(el('span', 'sep'), ...conv);
  }
  // voz, microfone e fone ficam só na barra de baixo (antes apareciam também aqui: dois controles da chamada)
  box.replaceChildren(...itens);
}

function renderTrilhoPessoas() {
  const box = $('trilho-pessoas');
  const on = comigo(pessoasVisiveis().filter((p) => doServidor(p)));
  const off = offlineVisiveis();
  const chave = JSON.stringify([on.map((p) => [p.id, p.nome, p.cor, p.status, p.fotoId, !!fotoDe(p), p.sala, p.transmitindo]), off.map((p) => [p.id, p.nome, p.cor, Math.floor((Date.now() - p.visto) / 60000)]), iconeAtual()]);
  if (box._chave === chave) return;
  box._chave = chave;
  const itens = [botaoTrilho('seta-trilho', 'setaEsq', 'Abrir', () => alternarColuna('online')), el('span', 'sep')];
  const pessoaT = (p, offline) => {
    const t = el('span', 't-pessoa' + (offline ? ' off' : ''));
    t.dataset.id = p.id;
    const w = el('span', 'av-wrap');
    w.append(avatar(p, 'p'));
    if (!offline) w.append(pontoStatus(p.status));
    t.append(w);
    const linha = offline ? (p.eu ? 'Invisível' : vistoOff(p)) : linhaPessoa(p) || STATUS[p.status];
    t.title = `${p.nome} · ${linha}`;
    t.onclick = (ev) => { ev.stopPropagation(); if (p.eu) abrirMeuPerfil(t); else if (!offline) abrirCartaoPerfil(st.presenca.get(p.id) || p, t); else abrirCartaoPerfil({ ...p, offline: true }, t); };
    return t;
  };
  for (const p of on) itens.push(pessoaT(p, false));
  // linha só entre grupos que têm gente (sem ninguém online, não sobram duas linhas seguidas)
  if (off.length) { if (on.length) itens.push(el('span', 'sep')); for (const p of off) itens.push(pessoaT(p, true)); }
  itens.push(el('span', 'espaco'));
  const img = el('img', 'marca-icone');
  img.src = `img/rvc-${iconeAtual()}-128.png`; img.alt = 'Sobre o RVC!'; img.title = `Sobre · ${st.versao}`;
  img.onclick = () => abrirConfig('sobre');
  itens.push(img);
  box.replaceChildren(...itens);
}

// ------------------------------------------------------------ quem já passou pelo grupo
const MAX_CONHECIDOS = 60;
let salvarConhecidos = 0;
/** Guarda nome, cor e quando a pessoa foi vista. Invisível não atualiza o "visto" (senão entregaria que está online). */
function lembrarPessoa(p) {
  if (!p) return;
  if (p.status === 'inv') { if (typeof lembrarChave === 'function') lembrarChave(p.id, p.pk, eu.conhecidos[p.id]); return; } // invisível: não guarda o perfil, mas a chave continua presa
  const c = eu.conhecidos[p.id];
  const dif = (k) => (c[k] || '') !== (p[k] || ''); // campo vazio e ausente contam igual (senão salvava a cada anúncio)
  const novo = !c || ['nome', 'cor', 'fotoId', 'bio', 'formato', 'gn', 'gp', 'mo', 'fn', 'nct', 'nsb', 'ef', 'sm', 'pr', 'eb', 'bannerId'].some((k) => (k === 'gn' || k === 'gp' ? String(c[k] || '') !== String(p[k] || '') : dif(k))) || JSON.stringify(c.bp || null) !== JSON.stringify(p.bp || null) || JSON.stringify(c.gnx || null) !== JSON.stringify(p.gnx || null) || (p.ver && c.ver !== p.ver) || (c.srvs || []).join() !== (p.srvs || []).join()
    || JSON.stringify(c.col || []) !== JSON.stringify(p.col || []) || (c.nj || 0) !== (p.nj || 0) || !!c.tst !== !!p.tst || (c.dg || 0) !== (p.dg || 0) || (c.hl || 0) !== (p.hl || 0);
  // foto (o id dela; a imagem fica guardada à parte) e bio continuam aparecendo quando a pessoa sai
  eu.conhecidos[p.id] = { nome: p.nome, cor: p.cor, visto: Date.now(), fotoId: p.fotoId || null, bio: p.bio || '', formato: p.formato || '', ...(p.gn ? { gn: p.gn } : {}), ...(p.gnx ? { gnx: p.gnx } : {}), ...(p.gp ? { gp: p.gp } : {}), ...(p.mo ? { mo: p.mo } : {}), ...(p.eb ? { eb: p.eb } : {}), ...(p.bp ? { bp: p.bp } : {}), ...(p.fn ? { fn: p.fn } : {}), ...(p.nct ? { nct: p.nct } : {}), ...(p.nsb ? { nsb: p.nsb } : {}), ...(p.ef ? { ef: p.ef } : {}), ...(p.sm ? { sm: p.sm } : {}), ...(p.pr ? { pr: p.pr } : {}), ...(p.bannerId ? { bannerId: p.bannerId } : {}), ...(p.ver ? { ver: p.ver } : {}), ...(p.srvs?.length ? { srvs: p.srvs.slice(0, 20) } : {}),
    // o resto do perfil também fica quando a pessoa sai: coleção de jogos, insígnias (tempo de RVC!, horas ao vivo, tester)
    ...(p.col?.length ? { col: p.col.slice(0, COL_ANUNCIO).map((x) => [x[0], x[1]]) } : {}), ...(p.nj ? { nj: p.nj } : {}), ...(p.tst ? { tst: 1 } : {}), ...(p.dg ? { dg: p.dg } : {}), ...(p.hl ? { hl: p.hl } : {}), ...(c?.pk ? { pk: c.pk, pkDesde: c.pkDesde } : {}), ...(desdeQueVejo(c) ? { des: desdeQueVejo(c) } : {}) };
  if (typeof lembrarChave === 'function') lembrarChave(p.id, p.pk, eu.conhecidos[p.id]);
  // nome novo salva logo; o "visto" só de vez em quando (o perfil inteiro vai para o disco: a cada 2 min era muito)
  if (novo || Date.now() - salvarConhecidos > 900000) { salvarConhecidos = Date.now(); podarConhecidos(); salvarEmBreve(); }
}
/** Desde quando eu vejo a pessoa: o mais antigo entre o que já estava guardado, a chave dela e agora (Fundador e patente). */
function desdeQueVejo(c) {
  const v = [c?.des, c?.pkDesde, c ? 0 : Date.now()].filter((t) => t >= Date.UTC(2026, 9, 1) && t <= Date.now());
  return v.length ? Math.min(...v) : c?.visto >= Date.UTC(2026, 9, 1) ? c.visto : Date.now();
}
function podarConhecidos() {
  const ids = Object.keys(eu.conhecidos);
  if (ids.length <= MAX_CONHECIDOS) return;
  // amigos e donos de servidor ficam sempre (a chave deles confere cargos e assinaturas)
  const fixos = new Set([DONO_GERAL, eu.servidor?.dono, ...eu.servidores.map((e) => e.dono), ...(eu.amizade?.amigos || [])]);
  ids.sort((a, b) => eu.conhecidos[b].visto - eu.conhecidos[a].visto);
  for (const id of ids.filter((x) => !fixos.has(x)).slice(Math.max(0, MAX_CONHECIDOS - ids.filter((x) => fixos.has(x)).length))) delete eu.conhecidos[id];
}
function conhecidosValidos(c) {
  const o = {};
  if (!c || typeof c !== 'object') return o;
  for (const [id, v] of Object.entries(c)) {
    if (typeof id !== 'string' || id.length > 64 || !v || typeof v !== 'object') continue;
    const visto = Number(v.visto);
    if (!Number.isFinite(visto)) continue;
    o[id] = { nome: texto(v.nome, 32) || 'Sem nome', cor: corValida(v.cor), visto, fotoId: idFotoValido(v.fotoId), bio: texto(v.bio, 80), formato: formatoValido(v.formato) };
    const gn = gradValido(v.gn), gp = gradValido(v.gp);
    if (gn) o[id].gn = gn;
    if (gn && gnxValido(v.gnx)) o[id].gnx = gnxValido(v.gnx);
    if (gp) o[id].gp = gp;
    if (molduraValida(v.mo)) o[id].mo = v.mo;
    if (fonteValida(v.fn)) o[id].fn = v.fn;
    if (corFxValida(v.nct)) o[id].nct = corFxValida(v.nct);
    if (corFxValida(v.nsb)) o[id].nsb = corFxValida(v.nsb);
    if (efeitoValido(v.ef)) o[id].ef = v.ef;
    if (texto(v.sm, 190).trim()) o[id].sm = texto(v.sm, 190).trim();
    if (texto(v.pr, 24).trim()) o[id].pr = texto(v.pr, 24).trim();
    if (/^\d+\.\d+\.\d+$/.test(v.ver || '')) o[id].ver = v.ver;
    if (Array.isArray(v.srvs)) { const l = v.srvs.filter((x) => typeof x === 'string' && x.length <= 64).slice(0, 20); if (l.length) o[id].srvs = l; }
    if (bolhaValida(v.eb)) o[id].eb = v.eb;
    if (Array.isArray(v.col)) { const l = v.col.slice(0, COL_ANUNCIO).filter((x) => Array.isArray(x) && texto(x[0], 48).trim()).map((x) => [texto(x[0], 48).trim(), Math.max(0, Math.min(1e5, Number(x[1]) || 0))]); if (l.length) o[id].col = l; }
    if (Number.isInteger(v.nj) && v.nj > 0 && v.nj <= COL_MAX) o[id].nj = v.nj;
    if (v.tst === 1) o[id].tst = 1;
    if (Number.isInteger(v.dg) && v.dg > 18000 && v.dg <= Date.now() / 864e5 + 1) o[id].dg = v.dg;
    if (Number.isInteger(v.hl) && v.hl > 0 && v.hl < 1e5) o[id].hl = v.hl;
    if (bolhaPersValida(v.bp)) o[id].bp = bolhaPersValida(v.bp);
    if (idFotoValido(v.bannerId)) o[id].bannerId = v.bannerId;
    const des = Number(v.des); if (des >= Date.UTC(2026, 9, 1) && des <= Date.now()) o[id].des = des;
    if (typeof v.pk === 'string' && v.pk.length >= 80 && v.pk.length <= 120) { o[id].pk = v.pk; o[id].pkDesde = Number(v.pkDesde) || 0; }
  }
  return o;
}
/** Tira da lista de offline (quem saiu do grupo). Volta se aparecer online de novo. */
function removerDaConversas(id) {
  if (st.dm === id) st.dm = null;
  delete eu.dms[id];
  salvarEmBreve(); render();
}
function removerConhecido(id) {
  delete eu.conhecidos[id];
  salvarEmBreve();
  render();
}
/** Cópias de teste (perfis que não são o principal) não ficam em "Offline" nem em "Conversas". */
function esquecerTeste(id) {
  if (!eu.conhecidos[id]) return;
  delete eu.conhecidos[id];
  salvarEmBreve();
}
// as duas cópias de teste da 1.1.0/1.1.1 entraram nas listas antes de existir a marca "teste"
const TESTES_ANTIGOS = ['14e0df47-e99e-4718-a7ed-0deb44211393', '06ac2b97-360e-4c6b-a69c-e1ec7288803a'];
function limparTestesAntigos() {
  if (souCopiaTeste()) return; // as próprias cópias de teste guardam umas às outras
  for (const id of TESTES_ANTIGOS) if (id !== eu.id && (eu.conhecidos[id] || eu.dms[id])) { delete eu.conhecidos[id]; delete eu.dms[id]; salvarEmBreve(); }
}


/** Offline = já esteve no grupo e não está anunciando agora (ou está invisível). */
function offlineVisiveis() {
  const on = new Set(pessoasVisiveis().map((p) => p.id)), rec = recAtual();
  // banido, ou tirado da lista depois da última vez que foi visto: some para todo mundo do servidor
  const fora = (id, c) => rec?.ban?.includes(id) || (rec?.exp?.[id] && (c.visto || 0) <= rec.exp[id]);
  const lista = Object.entries(eu.conhecidos)
    .filter(([id, c]) => !on.has(id) && id !== eu.id && (noGeral() || srvExtra(st.srv)?.vistos.includes(id)) && !fora(id, c))
    .map(([id, c]) => ({ id, ...c, offline: true }))
    .sort((a, b) => b.visto - a.visto);
  if (eu.nome && eu.status === 'inv') lista.unshift({ ...eu_comoPessoa(), offline: true, visto: Date.now() });
  return lista;
}

/** "agora", "há 5 min", "há 3 horas", "ontem", "há 4 dias", "12/11". */
/** "Offline há 5 min", "Offline desde ontem", "Offline desde 12/11". */
function offlineDesde(ts) {
  const q = quando(ts);
  return q === 'agora' ? 'Offline agora' : q.startsWith('há') ? `Offline ${q}` : `Offline desde ${q}`;
}
/** Linha do offline: "sem sinal" nos primeiros minutos de quem caiu sem fechar o app. */
const SEM_SINAL_MS = 3 * 60000;
function vistoOff(p) { const t = st.caiu.get(p.id); return t && Date.now() - t < SEM_SINAL_MS ? 'sem sinal' : quando(p.visto); }
function quando(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 90) return 'agora';
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) { const h = Math.round(s / 3600); return `há ${h} ${h === 1 ? 'hora' : 'horas'}`; }
  const d = new Date(ts), hoje = new Date();
  const dias = Math.round((new Date(hoje.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (dias === 1) return 'ontem';
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.round(dias / 30);
  if (meses < 12) return meses === 1 ? 'há 1 mês' : `há ${meses} meses`;
  return 'há mais de um ano';
}
function dataCompleta(ts) {
  const d = new Date(ts);
  return `${d.toLocaleDateString(local(), { day: '2-digit', month: '2-digit' })} às ${d.toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' })}`;
}

function renderOffline() {
  const ul = $('lista-offline');
  const lista = offlineVisiveis();
  $('rotulo-offline').classList.toggle('oculto', !lista.length);
  $('contagem-offline').textContent = String(lista.length);
  const chave = JSON.stringify(lista.map((p) => [p.id, p.nome, p.cor, p.eu ? 'inv' : vistoOff(p), p.fotoId, !!fotoDe(p)]));
  if (ul._chave === chave) return;
  ul._chave = chave;
  ul.replaceChildren(...lista.map((p) => {
    const li = el('li', 'pessoa off');
    li.dataset.id = p.id;
    const wrap = el('span', 'av-wrap'); wrap.append(avatar(p, 'p'));
    const semSinal = !p.eu && vistoOff(p) === 'sem sinal';
    const onde = el('div', 'onde');
    // caiu sem fechar o app: uma pílula âmbar com as barrinhas de sinal (antes era só o texto)
    if (semSinal) { const pl = el('span', 'pilula-sinal'); pl.append(icone('semSinal'), el('span', '', 'Sem sinal')); onde.append(pl); }
    else onde.textContent = p.eu ? 'Invisível' : vistoOff(p);
    const info = el('div', 'info'); info.append(el('div', 'nome', p.nome), onde);
    li.classList.toggle('sem-sinal', semSinal);
    li.append(wrap, info);
    li.dataset.dica = `Visto por último em ${dataCompleta(p.visto)}`;
    li.onclick = (e) => { e.stopPropagation(); if (p.eu) abrirMeuPerfil(li); else abrirCartaoPerfil(p, li); };
    return li;
  }));
}

// listas que rolam (salas e conversas): o fim esmaece em vez de cortar seco, só quando tem mais embaixo
function marcarRolagem(box) {
  const atualizar = () => {
    box.classList.toggle('tem-mais-baixo', box.scrollHeight - box.scrollTop - box.clientHeight > 2);
    box.classList.toggle('tem-mais-cima', box.scrollTop > 2);
  };
  box.addEventListener('scroll', atualizar, { passive: true });
  new ResizeObserver(atualizar).observe(box);
  new MutationObserver(atualizar).observe(box, { childList: true, subtree: true });
  atualizar();
}
for (const id of ['lista-salas', 'lista-conversas']) if ($(id)) marcarRolagem($(id));

// ------------------------------------------------------------ salas e conversas: o sulco entre elas arrasta
/** Fração da coluna para as salas (o resto é das conversas). Começa na metade e fica salva. */
const fracaoSalas = (x) => (Number.isFinite(+x) && +x >= 0.1 && +x <= 0.9 ? +x : 0.5);
function aplicarDivisaoSalas() { $('coluna-salas').style.setProperty('--f-salas', String(fracaoSalas(eu.divSalas))); }
(function ligarDivisaoSalas() {
  const d = $('div-conv'), salas = $('lista-salas'), convs = $('lista-conversas');
  if (!d) return;
  aplicarDivisaoSalas();
  let fim = null; // arrasto em andamento (para encerrar um que ficou pela metade)
  d.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    fim?.();
    // conversas recolhidas: não há o que dividir (antes o total virava só a altura das salas, e cada arrasto
    // encolhia mais, até travar lá em cima; só os dois cliques voltavam)
    if (convs.classList.contains('oculto') || !convs.offsetHeight) return;
    const y0 = e.clientY, h0 = salas.getBoundingClientRect().height, total = h0 + convs.getBoundingClientRect().height;
    if (total < 120) return;
    // o flex divide só o que sobra depois dos respiros (padding) de cada lista: a conta usa esse espaço livre,
    // para o sulco andar junto com o mouse em vez de escorregar
    const pad = (el) => { const c = getComputedStyle(el); return (parseFloat(c.paddingTop) || 0) + (parseFloat(c.paddingBottom) || 0); };
    const ps = pad(salas), livre = Math.max(1, total - ps - pad(convs));
    const minimo = Math.max(56, total * 0.12); // nenhuma das duas some de vez
    e.preventDefault();
    try { d.setPointerCapture(e.pointerId); } catch {}
    d.classList.add('arrastando');
    document.body.classList.add('arrastando-div');
    // limites: cada lista fica com pelo menos ~12% (e nunca fora de 10% a 90%, o que vale ao abrir de novo)
    const mover = (ev) => {
      const h = Math.max(minimo, Math.min(total - minimo, h0 + ev.clientY - y0));
      eu.divSalas = Math.round(Math.max(0.1, Math.min(0.9, (h - ps) / livre)) * 1000) / 1000;
      aplicarDivisaoSalas();
    };
    const acabar = () => {
      fim = null;
      d.removeEventListener('pointermove', mover);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) d.removeEventListener(t, acabar); // (antes tirava o null e os de cada arrasto ficavam)
      d.classList.remove('arrastando'); document.body.classList.remove('arrastando-div');
      eu.divSalas = fracaoSalas(eu.divSalas);
      aplicarDivisaoSalas();
      salvarEmBreve();
    };
    fim = acabar;
    d.addEventListener('pointermove', mover);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) d.addEventListener(t, acabar);
  });
  // teclado: setas sobem e descem
  d.tabIndex = 0;
  d.addEventListener('keydown', (e) => {
    const k = { ArrowUp: -0.05, ArrowDown: 0.05 }[e.key];
    if (!k) return;
    e.preventDefault();
    eu.divSalas = fracaoSalas(Math.max(0.1, Math.min(0.9, fracaoSalas(eu.divSalas) + k)));
    aplicarDivisaoSalas(); salvarEmBreve();
  });
  // dois cliques: volta para a metade
  d.addEventListener('dblclick', () => { eu.divSalas = 0.5; aplicarDivisaoSalas(); salvarEmBreve(); });
})();
