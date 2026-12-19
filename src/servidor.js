'use strict';
// Configurações do servidor: visão geral (nome, foto, dono, membros), canais, cargos e registro de auditoria.
// Todo mundo abre; cada parte só deixa mexer quem tem a permissão (o resto vê). Os dados ficam no registro assinado
// do servidor (rede.js): aqui só desenha e chama publicarServidor.

const CORES_CARGO = ['#1b8be0', '#2fb36d', '#e08a10', '#b04bd0', '#e5484d', '#12a4a4', '#d4a20a', '#6a7a90'];
let secSrv = 'geral';

/** Botão direito num servidor (cabeçalho, foto, doca). */
function menuServidor(pos, id = st.srv) {
  const aqui = (f) => () => { if (id !== st.srv) trocarServidor(id); f(); };
  const extra = srvExtra(id);
  const v = st.srv; st.srv = id;
  const pg = podeGerenciar(), pa = pode('auditoria'), dono = souDono();
  st.srv = v;
  const itens = [{ texto: 'Configurações do servidor', icone: icone('engrenagem'), acao: aqui(() => abrirCfgServidor()) }];
  const av = avisosSalas(id);
  if (av.nl || av.mencoes) itens.push({ texto: 'Marcar como lido', icone: icone('checks'), acao: () => marcarSrvLido(id) });
  if (extra) itens.push({ texto: 'Convidar', icone: icone('pessoaMais'), acao: () => copiarConvite(id) });
  const fixo = eu.srvsFixos.includes(id);
  itens.push({ texto: fixo ? 'Desafixar da barra' : 'Fixar na barra', icone: icone('fixar'), acao: () => {
    eu.srvsFixos = fixo ? eu.srvsFixos.filter((x) => x !== id) : [...eu.srvsFixos, id].slice(-BARRA_MAX);
    salvarEmBreve(); renderDocaServidor();
  } });
  itens.push(itemSilenciar('srv:' + id, ['Silenciar servidor', 'Reativar avisos']));
  if (pg) itens.push({ texto: 'Criar canal', icone: icone('mais'), acao: aqui(() => { $('inp-sala').value = ''; $('dlg-sala').showModal(); }) });
  if (pa) itens.push({ texto: 'Registro de auditoria', icone: icone('lista'), acao: aqui(() => abrirCfgServidor('auditoria')) });
  if (extra && !dono) itens.push('-', { texto: 'Sair do servidor', icone: icone('portaSair'), perigo: true, acao: () => sairDoServidor(id) });
  if (extra && dono) itens.push('-', { texto: 'Excluir servidor', icone: icone('lixo'), perigo: true, acao: aqui(() => excluirServidor()) });
  UI.abrirMenu(pos, itens);
}

// ------------------------------------------------------------ vários servidores
/** Abre outro servidor (vai para a barra no lugar do último, se não estava). */
function trocarServidor(id) {
  if (id !== 'geral' && !srvExtra(id)) id = 'geral';
  const mudou = st.srv !== id, vinhaDoInicio = noInicio || st.modoMsgs;
  const antes = servidoresDaBarra(), de = antes.indexOf(st.srv), para = antes.indexOf(id);
  st.srv = id; eu.srvAtual = id;
  const barra = servidoresDaBarra();
  if (!barra.includes(id)) { barra[barra.length - 1] = id; }
  eu.barraSrvs = barra;
  if (mudou) { st.verSala = null; if (st.modoMsgs) st.modoMsgs = false; if ($('dlg-servidor').open) $('dlg-servidor').close(); }
  salvarEmBreve();
  renderGrupo();
  entrarNoServidor();
  render();
  if (mudou) trocarPagina(vinhaDoInicio ? 0 : para < 0 || de < 0 ? 1 : Math.sign(para - de) || 1);
}
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function criarServidor(nome, rede, foto, fotoId) {
  nome = texto(nome, 32).trim();
  if (!nome) return;
  if (eu.servidores.length >= SERVIDORES_MAX) { aviso(`No máximo ${SERVIDORES_MAX} servidores.`, true); return; }
  const id = 'v-' + hex(6);
  eu.servidores.push({ id, dono: eu.id, nome, rede: REDES_PRONTAS.includes(rede) ? rede : 'radmin', rec: null, foto, fotoId, fotoTem: foto ? fotoId : null, auditoria: [], vistos: [], entrou: Date.now() });
  trocarServidor(id);
  if (await publicarServidor((s) => { s.nome = nome; s.fotoId = fotoId; }, ['servidor', nome])) { som('entrar'); registrar('info', 'servidor criado'); }
}
/** Convite: um texto para colar no + > Entrar com convite. Diz qual servidor e quem é o dono (o resto vem assinado dos membros).
 *  Servidor de IPv6 ou IP público: leva junto o código de conexão de quem convidou, e quem entra já se conecta por ele
 *  (antes cada um tinha de colar o código em Configurações > Conexão). Versões antigas leem só os 4 primeiros. */
function codigoConvite(id) {
  const e = srvExtra(id);
  const cod = ['ipv6', 'meuip'].includes(e.rede) ? meuCodigo() : '';
  const bin = new TextEncoder().encode(JSON.stringify(cod ? [e.id, e.dono, e.nome, e.rede, cod] : [e.id, e.dono, e.nome, e.rede]));
  return 'RVC-' + btoa(String.fromCharCode(...bin)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function copiarConvite(id) { navigator.clipboard.writeText(codigoConvite(id)).then(() => aviso('Convite copiado.', 'ok')).catch(() => {}); }
function lerConvite(t) {
  const m = /RVC-([\w-]{10,400})/.exec(String(t || ''));
  if (!m) return null;
  try {
    const b = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const [id, dono, nome, rede, cod] = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
    if (!idServidorOk(id) || !idOk(dono) || !texto(nome, 32).trim()) return null;
    return { id, dono, nome: texto(nome, 32).trim(), rede: Object.hasOwn(REDES, rede) ? rede : 'radmin', cod: typeof cod === 'string' && lerCodigo(cod) ? cod : null };
  } catch { return null; }
}
function entrarComConvite() {
  pedirNome('Entrar com convite', '', (v) => {
    const c = lerConvite(v);
    if (!c) { aviso('Convite inválido.', true); return; }
    const mudouConexao = usarCodigoDoConvite(c);
    if (srvExtra(c.id)) { trocarServidor(c.id); return; }
    if (eu.servidores.length >= SERVIDORES_MAX) { aviso(`No máximo ${SERVIDORES_MAX} servidores.`, true); return; }
    const { cod, ...srv } = c;
    eu.servidores.push({ ...srv, rec: null, foto: null, fotoId: null, fotoTem: null, auditoria: [], vistos: [], entrou: Date.now() });
    trocarServidor(c.id);
    anunciar();
    som('entrar');
    aviso(mudouConexao ? `Você entrou no ${c.nome}. Conexão: Automático.` : `Você entrou no ${c.nome}.`, 'ok');
  }, 'RVC-…');
}
/** O código que veio no convite entra na lista de Conexão (sem precisar colar em Configurações). Quem estava só no
 *  Radmin passa para o Automático, que usa o Radmin e também a internet. Devolve true se mudou a conexão. */
function usarCodigoDoConvite(c) {
  if (!c.cod) return false;
  if (!eu.codigos.includes(c.cod)) eu.codigos = [...eu.codigos, c.cod].slice(-32);
  let mudou = false;
  if (eu.conexao === 'radmin') { eu.conexao = 'auto'; mudou = true; if (typeof aplicarConexao === 'function') aplicarConexao(); }
  definirAmigos(); salvarEmBreve();
  return mudou;
}
async function sairDoServidor(id) {
  const e = srvExtra(id);
  if (!e || e.dono === eu.id) return;
  if (!(await confirmar(`Sair do ${e.nome}?`, 'Para voltar, precisa de outro convite.', 'Sair'))) return;
  if (st.salaSrv === id) sairSala();
  eu.servidores = eu.servidores.filter((x) => x.id !== id);
  eu.barraSrvs = eu.barraSrvs.filter((x) => x !== id);
  eu.srvsFixos = eu.srvsFixos.filter((x) => x !== id);
  trocarServidor(st.srv === id ? 'geral' : st.srv);
  anunciar();
}
/** Excluir o servidor aberto (só o dono): some para todos, com os canais e as conversas. */
async function excluirServidor() {
  const e = srvExtra(st.srv);
  if (!e || !souDono()) return;
  if (!(await confirmar(`Excluir ${e.nome}?`, 'Some para todos, com os canais e as conversas. Não dá para desfazer.', 'Excluir')) || st.srv !== e.id) return;
  if (await publicarServidor((s) => { s.fim = true; }, ['fim', e.nome])) aviso('Servidor excluído.', 'ok');
}
/** Expulsar (volta com outro convite) ou banir (não volta). */
/** No Geral (a rede toda) não há convite: "expulsar" tira da lista de todos, e a pessoa volta se aparecer de novo. */
async function expulsar(id, banir) {
  if (!podeExpulsar(eu.id, id)) return;
  const nome = nomeMembro(id), srv = st.srv, geral = noGeral();
  const [titulo, texto2, botao] = banir
    ? [`Banir ${nome}?`, geral ? 'Some da lista de todos e não entra mais nas salas.' : 'Não consegue entrar de novo, nem com convite.', 'Banir']
    : geral ? [`Tirar ${nome} da lista?`, 'Some para todos. Volta se aparecer online de novo.', 'Tirar']
      : [`Expulsar ${nome}?`, 'Consegue voltar com um convite novo.', 'Expulsar'];
  // a confirmação espera: se trocou de servidor nesse meio tempo, não age no servidor errado
  if (!(await confirmar(titulo, texto2, botao)) || st.srv !== srv) return;
  publicarServidor((s) => {
    if (banir) s.ban = [...new Set([...(s.ban || []), id])];
    else s.exp = { ...(s.exp || {}), [id]: Date.now() };
  }, [banir ? 'baniu' : 'expulsou', nome], false, true);
}
function desbanir(id) {
  if (!podeExpulsar(eu.id, id)) return;
  publicarServidor((s) => { s.ban = (s.ban || []).filter((x) => x !== id); }, ['desbaniu', nomeMembro(id)], false, true);
}

/** O + da barra: criar ou entrar. */
function menuMaisServidores(pos) {
  UI.abrirMenu(pos, [
    { texto: 'Criar servidor', icone: icone('mais'), acao: () => abrirGrupo(true) },
    { texto: 'Entrar com convite', icone: icone('pessoaMais'), acao: entrarComConvite },
  ]);
}
/** Segurar um servidor da barra: todos os servidores (escolher um põe na barra) e o +. */
function menuListaServidores(pos) {
  const todos = ['geral', ...eu.servidores.map((e) => e.id)];
  const itens = todos.map((id) => {
    const v = st.srv; st.srv = id; const g = grupoAtual(); st.srv = v;
    return { texto: g.nome, marcado: id === st.srv, acao: () => trocarServidor(id) };
  });
  itens.push('-', { texto: 'Criar servidor', icone: icone('mais'), acao: () => abrirGrupo(true) }, { texto: 'Entrar com convite', icone: icone('pessoaMais'), acao: entrarComConvite });
  UI.abrirMenu(pos, itens);
}
/** Botões de rede (Criar servidor e Visão geral). */
function montarRedes(box, atual, aoEscolher) {
  box.replaceChildren();
  for (const [k, nome] of Object.entries(REDES)) {
    const b = el('button', 'segmento' + (k === atual ? ' sel' : ''), nome); b.type = 'button';
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === atual));
    if (!REDES_PRONTAS.includes(k)) { b.disabled = true; b.dataset.dica = 'Em breve'; }
    b.onclick = () => { for (const x of box.children) { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', String(x === b)); } aoEscolher(k); };
    box.append(b);
  }
}

function abrirCfgServidor(sec = 'geral') {
  const d = $('dlg-servidor');
  if (!d.open) { som('abrir'); d.classList.toggle('janela', !!st.sala); d.showModal(); } // na chamada: janela sobre o app
  mostrarSecSrv(sec);
}
function mostrarSecSrv(sec) {
  if (sec === 'auditoria' && !pode('auditoria')) sec = 'geral';
  const ordem = ['geral', 'canais', 'cargos', 'auditoria'];
  const dir = ordem.indexOf(sec) >= ordem.indexOf(secSrv) ? 1 : -1;
  if (sec !== secSrv && $('dlg-servidor').open) som('aba');
  secSrv = sec;
  for (const b of $('dlg-servidor').querySelectorAll('.config-aba')) b.classList.toggle('sel', b.dataset.srv === sec);
  for (const s of $('dlg-servidor').querySelectorAll('.config-sec')) {
    const mostrar = s.dataset.srv === sec;
    // igual às Configurações: desliza do lado certo, desfoca de leve e as partes entram em onda
    // (clique rápido: o que ainda estava entrando para na hora, sem sobrar uma cópia no meio do caminho)
    if (!mostrar && !s.classList.contains('oculto')) for (const a of s.getAnimations({ subtree: true })) a.cancel();
    if (mostrar && s.classList.contains('oculto')) {
      const tok = s._onda = {};
      requestAnimationFrame(() => { if (s._onda === tok && !s.classList.contains('oculto')) ondaEntrada(s.querySelectorAll(':scope > div > *'), 40, 45, true); });
      UI.animar(s, [{ opacity: 0, transform: `translateY(${18 * dir}px) scale(.985)`, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)', offset: .6 }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 380, easing: UI.SUAVE });
    }
    s.classList.toggle('oculto', !mostrar);
  }
  renderCfgServidor();
  requestAnimationFrame(() => {
    const b = $('dlg-servidor').querySelector(`.config-aba[data-srv="${sec}"]`), m = $('srv-marcador');
    if (!b?.offsetHeight) return;
    m.style.height = b.offsetHeight + 'px'; m.style.transform = `translateY(${b.offsetTop}px)`; m.style.opacity = 1;
  });
}

/** Todo mundo que este PC conhece do servidor: você, quem está online e quem já esteve. */
function membrosServidor() {
  const m = new Map();
  m.set(eu.id, { id: eu.id, eu: true, nome: eu.nome, cor: eu.cor, on: true });
  const vistos = noGeral() ? Object.keys(eu.conhecidos) : srvExtra(st.srv)?.vistos || [];
  for (const id of vistos) if (id !== eu.id && eu.conhecidos[id]) m.set(id, { ...eu.conhecidos[id], id, on: false });
  if (!noGeral()) m.set(donoServidor(), m.get(donoServidor()) || { id: donoServidor(), nome: eu.conhecidos[donoServidor()]?.nome || '?', on: false });
  for (const p of st.presenca.values()) if ((!p.teste || souCopiaTeste()) && doServidor(p)) m.set(p.id, { ...p, on: true });
  const dono = donoServidor();
  return [...m.values()].sort((a, b) => (b.id === dono) - (a.id === dono) || cargosDe(b.id).length - cargosDe(a.id).length || b.on - a.on || (a.nome || '').localeCompare(b.nome || ''));
}
const nomeMembro = (id) => (id === eu.id ? eu.nome : st.presenca.get(id)?.nome || eu.conhecidos[id]?.nome || '?');
const avatarMembro = (p, cls = 'p') => (p.eu ? meuAvatar(cls) : avatar(p, cls));
function chipCargo(c, aoTirar) {
  const ch = el('span', 'chip-cargo'); ch.style.setProperty('--cor', c.cor);
  ch.append(el('i'), el('span', 'nome', c.nome));
  if (aoTirar) { const x = el('button', 'chip-x'); x.type = 'button'; x.append(icone('fechar')); x.dataset.dica = 'Tirar'; x.onclick = aoTirar; ch.append(x); }
  return ch;
}
function cartao(titulo, ...filhos) {
  const c = el('div', 'cartao-cfg');
  if (titulo) c.append(el('h3', '', titulo));
  c.append(...filhos);
  return c;
}

/** Troca o conteúdo de uma aba só se mudou de verdade: um aviso de rede que não mexe em nada não refaz os cartões
 * (refazer reiniciava as animações e as bolhas embaixo do mouse, e o campo em edição perdia o foco). */
function trocarSeMudou(box, filhos) {
  const t = document.createElement('div'); t.append(...filhos);
  const valores = [...t.querySelectorAll('input, textarea, select')].map((x) => x.type === 'checkbox' ? x.checked : x.value).join('\u0001');
  const sig = (st.srv || 'geral') + '\u0003' + t.innerHTML + '\u0002' + valores; // outro servidor: botões novos, mesmo com o mesmo HTML
  if (box._sig === sig && box.childElementCount) return false;
  box._sig = sig; box.replaceChildren(...t.childNodes);
  return true;
}
function renderCfgServidor() {
  if (!$('dlg-servidor').open) return;
  // cabeçalho da coluna: o servidor
  const cab = $('srv-cab');
  const ban = el('span', 'ban'); ban.style.setProperty('--cor', '#1b8be0');
  const txt = el('span', 'txt'); txt.append(el('b', 'nome', grupoAtual().nome), el('small', '', `${membrosServidor().length} membros`));
  const cp = el('span', 'cp'); cp.append(fotoServidor('srv-cab-foto'), txt);
  cab.className = 'cfg-eu srv-cab'; cab.replaceChildren(ban, cp);
  $('dlg-servidor').querySelector('[data-srv="auditoria"].config-aba').classList.toggle('oculto', !pode('auditoria'));
  ({ geral: renderSrvGeral, canais: renderSrvCanais, cargos: renderSrvCargos, auditoria: renderSrvAuditoria })[secSrv]();
}

function renderSrvGeral() {
  const membros = membrosServidor(), dono = donoServidor();
  const topo = el('div', 'srv-topo');
  const info = el('div', 'srv-info');
  info.append(el('b', 'srv-nome', grupoAtual().nome), el('small', '', `${membros.length} membros · ${membros.filter((m) => m.on).length} online`));
  topo.append(fotoServidor('srv-foto-grande'), info);
  if (pode('servidor')) { const ed = el('button', 'btn'); ed.type = 'button'; ed.append(icone('lapis'), 'Editar'); ed.onclick = () => abrirGrupo(); topo.append(ed); }
  const linhaDono = el('div', 'opcao-linha');
  const quem = el('span', 'srv-pessoa'); quem.append(avatarMembro(membros.find((m) => m.id === dono) || { id: dono, nome: nomeMembro(dono) }), el('span', 'nome', nomeMembro(dono)));
  linhaDono.append(el('span', '', 'Dono'), quem);
  const extra = srvExtra(st.srv), rec = recAtual();
  const linhaRede = el('div', 'opcao-linha'); linhaRede.append(el('span', '', 'Rede'));
  if (extra && souDono()) {
    const seg = el('div', 'segmentos srv-redes');
    montarRedes(seg, rec?.rede || extra.rede, (r) => publicarServidor((x) => { x.rede = r; }, ['rede', REDES[r]]).catch(() => false).then((ok) => { if (!ok) { $('srv-geral')._sig = null; renderSrvGeral(); } })); // não foi: o botão marcado volta
    linhaRede.append(seg);
  } else linhaRede.append(el('span', 'srv-valor', extra ? REDES[rec?.rede || extra.rede] : REDES[minhaRede()]));
  const linhas = [linhaDono, linhaRede];
  if (rec?.criado) { const l = el('div', 'opcao-linha'); l.append(el('span', '', 'Criado em'), el('span', 'srv-valor', new Date(rec.criado).toLocaleDateString(local(), { day: 'numeric', month: 'long', year: 'numeric' }))); linhas.push(l); }
  if (extra) {
    const l = el('div', 'opcao-linha'), b = el('button', 'btn pequeno'); b.type = 'button'; b.append(icone('copiar'), 'Copiar convite'); b.onclick = () => copiarConvite(extra.id);
    l.append(el('span', '', 'Convite'), b); linhas.push(l);
  }
  const lista = el('ul', 'srv-membros');
  for (const m of membros) {
    const li = el('li', 'srv-membro' + (m.on ? ' on' : ''));
    const ap = recAtual()?.ap?.[m.id];
    const nome = el('span', 'nome');
    nome.append(pintarNome(el('b', '', ap || m.nome || '?'), m.eu ? { eu: true } : m, true));
    if (ap) nome.append(el('small', 'srv-real', m.nome || ''));
    const chips = el('span', 'srv-chips');
    if (m.id === dono) { const c = el('span', 'chip-dono'); c.append(icone('coroa')); c.dataset.dica = 'Dono'; chips.append(c); }
    for (const c of cargosDe(m.id)) chips.append(chipCargo(c));
    li.append(avatarMembro(m), nome, chips);
    if (!m.eu) li.addEventListener('contextmenu', (e) => { e.preventDefault(); menuPessoa({ x: e.clientX, y: e.clientY }, m.id, li); });
    if (podeApelidar(eu.id, m.id)) { const b = el('button', 'ic-btn'); b.type = 'button'; b.append(icone('lapis')); b.dataset.dica = 'Mudar apelido'; b.onclick = () => abrirApelido(m.id); li.append(b); }
    lista.append(li);
  }
  const cartoes = [cartao('', topo), cartao('Servidor', ...linhas), cartao(`Membros · ${membros.length}`, lista)];
  if (rec?.ban?.length) {
    const ban = el('ul', 'srv-membros');
    for (const id of rec.ban) {
      const li = el('li', 'srv-membro');
      const nome = el('span', 'nome'); nome.append(el('b', '', nomeMembro(id)));
      li.append(avatarMembro({ id, nome: nomeMembro(id), cor: eu.conhecidos[id]?.cor }), nome);
      if (podeExpulsar(eu.id, id)) { const b = el('button', 'btn pequeno'); b.type = 'button'; b.textContent = 'Desbanir'; b.onclick = () => desbanir(id); li.append(b); }
      ban.append(li);
    }
    cartoes.push(cartao(`Banidos · ${rec.ban.length}`, ban));
  }
  trocarSeMudou($('srv-geral'), cartoes);
}

function renderSrvCanais() {
  const pod = podeGerenciar();
  const box = [];
  if (pod) {
    const f = el('form', 'srv-novo');
    const inp = el('input'); inp.maxLength = 32; inp.placeholder = 'Nome do canal'; inp.autocomplete = 'off';
    const b = el('button', 'btn primario'); b.append(icone('mais'), 'Criar canal');
    f.append(inp, b);
    f.onsubmit = (e) => { e.preventDefault(); const n = inp.value; inp.value = ''; criarCanal(n, false); };
    box.push(cartao('Novo canal', f));
  }
  const lista = el('ul', 'srv-lista');
  for (const c of canaisServidor()) {
    const li = el('li', 'srv-canal');
    const ic = el('span', 'srv-canal-ic'); ic.append(icone('altoFalante'));
    li.append(ic, el('span', 'nome', c.nome));
    if (pod) {
      const ren = el('button', 'ic-btn'); ren.type = 'button'; ren.append(icone('lapis')); ren.dataset.dica = 'Renomear'; ren.onclick = () => abrirRenomear({ ...c, fixo: true });
      const exc = el('button', 'ic-btn perigo'); exc.type = 'button'; exc.append(icone('lixo')); exc.dataset.dica = 'Excluir canal'; exc.onclick = () => excluirCanal(c);
      li.append(ren, exc);
    }
    lista.append(li);
  }
  if (!lista.children.length) lista.append(estadoVazio('altoFalante', 'Nenhum canal', 'pequeno'));
  box.push(cartao('Canais', lista));
  trocarSeMudou($('srv-canais'), box);
}

// ------------------------------------------------------------ cargos (só o dono mexe; os outros veem)
const mudarCargos = (f, evento) => publicarServidor((s) => f(s.cg), evento, true);
function novoCargo() {
  const n = recAtual()?.cg?.cargos.length || 0;
  if (n >= CARGOS_MAX) return;
  const nome = n ? `Cargo ${n + 1}` : 'Moderador';
  return mudarCargos((cg) => cg.cargos.push({ id: 'k-' + crypto.randomUUID().slice(0, 6), nome, cor: CORES_CARGO[n % CORES_CARGO.length], p: n ? [] : ['canais', 'mover'] }), ['cargo+', nome]);
}
async function excluirCargo(c) {
  const srv = st.srv;
  if (!(await confirmar(`Excluir ${c.nome}?`, 'Quem tem esse cargo perde as permissões dele.', 'Excluir')) || st.srv !== srv) return;
  mudarCargos((cg) => {
    cg.cargos = cg.cargos.filter((k) => k.id !== c.id);
    for (const [id, l] of Object.entries(cg.membros)) { cg.membros[id] = l.filter((x) => x !== c.id); if (!cg.membros[id].length) delete cg.membros[id]; }
  }, ['cargo-', c.nome]);
}
/** Sobe o cargo uma posição: quem está mais acima manda em quem está embaixo (apelidos). */
const subirCargo = (c) => mudarCargos((cg) => { const i = cg.cargos.findIndex((k) => k.id === c.id); if (i > 0) cg.cargos.splice(i - 1, 2, cg.cargos[i], cg.cargos[i - 1]); }, ['ordem', c.nome]);
const editarCargo = (id, f, nome) => mudarCargos((cg) => { const c = cg.cargos.find((k) => k.id === id); if (c) f(c); }, ['cargo~', nome]);
function darCargo(c, pid) { return mudarCargos((cg) => { if (!cg.cargos.some((x) => x.id === c.id)) return; cg.membros[pid] = [...new Set([...(cg.membros[pid] || []), c.id])]; }, ['deu', c.nome, nomeMembro(pid)]); }
function tirarCargo(c, pid) {
  return mudarCargos((cg) => { cg.membros[pid] = (cg.membros[pid] || []).filter((x) => x !== c.id); if (!cg.membros[pid].length) delete cg.membros[pid]; }, ['tirou', c.nome, nomeMembro(pid)]);
}

function renderSrvCargos() {
  const dono = souDono(), cargos = recAtual()?.cg?.cargos || [];
  const box = [];
  const topo = el('div', 'srv-cargos-topo');
  const dc = el('span', 'chip-dono'); dc.append(icone('coroa'));
  topo.append(dc, el('span', '', `O dono (${nomeMembro(donoServidor())}) pode tudo.`));
  if (dono && cargos.length < CARGOS_MAX) { const b = el('button', 'btn primario'); b.type = 'button'; b.append(icone('mais'), 'Novo cargo'); b.onclick = novoCargo; topo.append(b); }
  box.push(cartao('', topo));
  for (const c of cargos) {
    const cab = el('div', 'cargo-cab');
    const cor = el('button', 'cargo-cor'); cor.type = 'button'; cor.style.setProperty('--cor', c.cor); cor.dataset.dica = 'Cor';
    cor.disabled = !dono;
    cor.onclick = () => {
      const linha = el('div', 'cargo-cores');
      for (const k of CORES_CARGO) { const b = el('button', 'cargo-cor' + (k === c.cor ? ' sel' : '')); b.type = 'button'; b.style.setProperty('--cor', k); b.onclick = () => { UI.fecharMenu(); if (k !== c.cor) editarCargo(c.id, (x) => { x.cor = k; }, c.nome); }; linha.append(b); }
      UI.abrirMenu({ ancora: cor }, [{ elemento: linha }]);
    };
    const nome = el('input', 'cargo-nome'); nome.value = c.nome; nome.maxLength = 24; nome.disabled = !dono; nome.setAttribute('aria-label', 'Nome do cargo');
    nome.onchange = () => { const v = nome.value.trim(); if (v && v !== c.nome) editarCargo(c.id, (x) => { x.nome = v; }, v); else nome.value = c.nome; };
    cab.append(cor, nome);
    if (dono && cargos.indexOf(c) > 0) { const u = el('button', 'ic-btn'); u.type = 'button'; u.append(icone('setaCima')); u.dataset.dica = 'Subir|Cargo mais alto manda nos de baixo'; u.onclick = () => subirCargo(c); cab.append(u); }
    if (dono) { const x = el('button', 'ic-btn perigo'); x.type = 'button'; x.append(icone('lixo')); x.dataset.dica = 'Excluir cargo'; x.onclick = () => excluirCargo(c); cab.append(x); }
    const perms = Object.entries(PERMISSOES).map(([k, txt]) => {
      const l = el('div', 'opcao-linha'); const sw = el('button', 'sw'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', txt);
      chave(sw, c.p.includes(k)); sw.disabled = !dono;
      sw.onclick = () => editarCargo(c.id, (x) => { x.p = x.p.includes(k) ? x.p.filter((y) => y !== k) : [...x.p, k]; }, c.nome);
      l.append(el('span', '', txt), sw);
      return l;
    });
    const quem = el('div', 'cargo-membros');
    const com = Object.entries(recAtual().cg.membros).filter(([, l]) => l.includes(c.id)).map(([id]) => id);
    for (const id of com) {
      const p = el('span', 'srv-pessoa mini'); p.append(avatarMembro(membrosServidor().find((m) => m.id === id) || { id, nome: nomeMembro(id) }), el('span', 'nome', nomeMembro(id)));
      if (dono) { const x = el('button', 'chip-x'); x.type = 'button'; x.append(icone('fechar')); x.dataset.dica = 'Tirar'; x.onclick = () => tirarCargo(c, id); p.append(x); }
      quem.append(p);
    }
    if (dono) {
      const add = el('button', 'btn pequeno'); add.type = 'button'; add.append(icone('mais'), 'Adicionar');
      add.onclick = () => {
        const fora = membrosServidor().filter((m) => !com.includes(m.id));
        UI.abrirMenu({ ancora: add }, fora.length ? fora.map((m) => ({ texto: m.nome || '?', acao: () => darCargo(c, m.id) })) : [{ rotulo: 'Todo mundo já tem' }]);
      };
      quem.append(add);
    } else if (!com.length) quem.append(el('small', 'srv-ninguem', 'Ninguém'));
    const card = cartao('', cab, ...perms, el('h3', '', 'Membros'), quem);
    card.classList.add('cartao-cargo'); card.style.setProperty('--cor', c.cor);
    box.push(card);
  }
  if (!cargos.length) box.push(cartao('', estadoVazio('escudo', dono ? 'Crie um cargo para dar permissões' : 'Nenhum cargo', 'pequeno')));
  trocarSeMudou($('srv-cargos'), box);
}

// ------------------------------------------------------------ apelidos (valem só neste servidor)
function abrirApelido(id) {
  if (!podeApelidar(eu.id, id)) return;
  const real = id === eu.id ? eu.nome : st.presenca.get(id)?.nome || eu.conhecidos[id]?.nome || '';
  pedirNome('Apelido no servidor', recAtual()?.ap?.[id] || '', (v) => {
    v = v.slice(0, 32);
    if (v === (recAtual()?.ap?.[id] || '') || v === real && !recAtual()?.ap?.[id]) return;
    publicarServidor((s) => { s.ap ||= {}; if (v && v !== real) s.ap[id] = v; else delete s.ap[id]; }, ['apelido', real, v !== real ? v : ''], false, true);
  }, real);
}

// ------------------------------------------------------------ registro de auditoria
const ACAO_TXT = { criou: 'criou o canal', renomeou: 'renomeou o canal', excluiu: 'excluiu o canal', grupo: 'renomeou o servidor', foto: 'trocou a foto do servidor',
  'cargo+': 'criou o cargo', 'cargo-': 'excluiu o cargo', 'cargo~': 'editou o cargo', deu: 'deu o cargo', tirou: 'tirou o cargo', apelido: 'mudou o apelido de', ordem: 'subiu o cargo', servidor: 'criou o servidor', rede: 'mudou a rede para', expulsou: 'expulsou', baniu: 'baniu', desbaniu: 'desbaniu', fim: 'excluiu o servidor',
  moveu: 'moveu', 'tirou-sala': 'tirou', 'emoji+': 'adicionou o emoji', 'emoji-': 'removeu um emoji', 'som+': 'adicionou o som', 'som-': 'removeu um som' };
const ACAO_IC = { criou: 'mais', renomeou: 'lapis', excluiu: 'lixo', grupo: 'lapis', foto: 'imagem', 'cargo+': 'escudo', 'cargo-': 'lixo', 'cargo~': 'escudo', deu: 'escudo', tirou: 'escudo', apelido: 'lapis', ordem: 'escudo', servidor: 'mais', rede: 'rede', expulsou: 'portaSair', baniu: 'escudo', desbaniu: 'escudo', fim: 'lixo',
  moveu: 'altoFalante', 'tirou-sala': 'sair', 'emoji+': 'emoji', 'emoji-': 'lixo', 'som+': 'sons', 'som-': 'lixo' };
const ACAO_LIGA = { renomeou: 'para', grupo: 'para', deu: 'para', tirou: 'de', apelido: 'para', moveu: 'para', 'tirou-sala': 'da sala' };
const ACAO_PERIGO = ['excluiu', 'cargo-', 'expulsou', 'baniu', 'fim', 'tirou-sala', 'emoji-', 'som-'];
/** Emojis e sons do servidor também entram no registro: cada item já vem assinado por quem o pôs (ou tirou). */
function auditoriaPacotes() {
  const srv = st.srv || 'geral';
  return (eu.pacotes?.[srv]?.itens || []).map((i) => [i.ts, i.por, (i.t === 'e' ? 'emoji' : 'som') + (i.x ? '-' : '+'), i.x ? '' : i.t === 'e' ? ':' + i.n + ':' : i.n, '']);
}
function renderSrvAuditoria() {
  const lista = el('ul', 'auditoria');
  const todas = [...auditoriaAtual(), ...auditoriaPacotes()].sort((x, y) => y[0] - x[0]).slice(0, 200);
  const itens = todas.map(([ts, por, acao, a, b]) => {
    const li = el('li', 'aud-item');
    const ic = el('span', 'aud-ic' + (ACAO_PERIGO.includes(acao) ? ' perigo' : '')); ic.append(icone(ACAO_IC[acao] || 'lapis'));
    const txt = el('span', 'aud-txt');
    txt.append(el('b', 'nome', por === eu.id ? 'Você' : nomeMembro(por)), ' ', el('span', '', acao === 'apelido' && !b ? 'tirou o apelido de' : ACAO_TXT[acao] || 'fez uma alteração'));
    if (a && ACAO_TXT[acao]) txt.append(' ', el('b', 'nome', a));
    if (b && ACAO_TXT[acao]) txt.append(' ', el('span', '', ACAO_LIGA[acao] || 'para'), ' ', el('b', 'nome', b));
    li.append(ic, txt, el('small', '', dataCompleta(ts)));
    return li;
  });
  lista.replaceChildren(...(itens.length ? itens : [estadoVazio('lista', 'Nenhuma alteração ainda', 'pequeno')]));
  trocarSeMudou($('srv-auditoria'), [cartao('', lista)]);
}

// ------------------------------------------------------------ ligar
(() => {
  for (const o of $('dlg-servidor').querySelectorAll('.orbe-cfg[data-srvic]')) o.append(icone(o.dataset.srvic));
  for (const b of $('dlg-servidor').querySelectorAll('.config-aba')) b.onclick = () => mostrarSecSrv(b.dataset.srv);
  $('btn-srv-fechar').onclick = () => { som('fechar'); $('dlg-servidor').close(); };
  $('dlg-servidor').addEventListener('click', (e) => { if (e.target === $('dlg-servidor') && e.target.classList.contains('janela')) $('btn-srv-fechar').click(); });
})();
