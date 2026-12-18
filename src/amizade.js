// Amizade: pedir, aceitar, recusar e desfazer, direto entre os dois PCs (sem servidor).
// eu.amizade = { amigos: [ids], env: [ids que pedi], rec: [ids que me pediram] }.
// Amigos em comum: mando a minha lista só quando abro o cartão de alguém; a pessoa devolve só o que bate com a dela.

const AMIZADE_MAX = 200;
function amizadeValida(a) {
  const l = (x) => (Array.isArray(x) ? [...new Set(x.filter(idOk))] : []).slice(-AMIZADE_MAX);
  const o = a && typeof a === 'object' ? a : {};
  const amigos = l(o.amigos);
  const nomes = {};
  for (const [k, v] of Object.entries(o.nomes && typeof o.nomes === 'object' ? o.nomes : {}).slice(-AMIZADE_MAX)) if (idOk(k)) nomes[k] = texto(v, 32) || 'Sem nome';
  // pend: recusar/desfazer feito com a pessoa offline, mandado quando ela voltar
  const pend = {};
  for (const [k, v] of Object.entries(o.pend && typeof o.pend === 'object' ? o.pend : {}).slice(-AMIZADE_MAX)) if (idOk(k) && (v === 'recusar' || v === 'desfazer') && !amigos.includes(k)) pend[k] = v;
  return { amigos, env: l(o.env).filter((x) => !amigos.includes(x)), rec: l(o.rec).filter((x) => !amigos.includes(x)), nomes, pend };
}
const ehAmigo = (id) => eu.amizade.amigos.includes(id);
const tirarDe = (lista, id) => { const i = lista.indexOf(id); if (i >= 0) lista.splice(i, 1); };
function nomeDe(id) { return st.presenca.get(id)?.nome || eu.conhecidos[id]?.nome || eu.amizade.nomes[id] || 'Sem nome'; }
/** Guarda o nome de quem entra na amizade (pode ser de outro servidor, fora da lista de conhecidos). */
function anotarNome(id) { const n = st.presenca.get(id)?.nome; if (n) eu.amizade.nomes[id] = n; }

function mandarAmizade(p, acao) {
  if (!p?.porta) return false;
  enviarDireto(p.ip, p.porta, { tipo: 'amizade', acao });
  return true;
}
function mudouAmizade() { salvarEmBreve(); render(); renderPedidosAmizade(); }

function pedirAmizade(p) {
  if (ehAmigo(p.id)) return;
  delete eu.amizade.pend?.[p.id];
  // ela já tinha me pedido: pedir de volta é aceitar
  if (eu.amizade.rec.includes(p.id)) { aceitarAmizade(p); return; }
  if (!mandarAmizade(p, 'pedir')) { aviso('Só dá para adicionar quem está online.', true); return; }
  if (!eu.amizade.env.includes(p.id)) eu.amizade.env.push(p.id);
  anotarNome(p.id);
  aviso('Pedido enviado.', 'ok');
  mudouAmizade();
}
function aceitarAmizade(p) {
  if (!mandarAmizade(p, 'aceitar')) { aviso('Só dá para aceitar com a pessoa online.', true); return; }
  delete eu.amizade.pend?.[p.id];
  tirarDe(eu.amizade.rec, p.id); tirarDe(eu.amizade.env, p.id);
  if (!ehAmigo(p.id)) eu.amizade.amigos.push(p.id);
  anotarNome(p.id);
  aviso(`Você e ${p.nome || nomeDe(p.id)} agora são amigos.`, 'ok');
  mudouAmizade();
}
/** Recusar/desfazer com a pessoa offline: fica guardado e vai quando ela aparecer (senão o outro lado ficava preso). */
function mandarOuGuardar(p, acao) {
  const a = eu.amizade;
  a.pend ||= {};
  if (mandarAmizade(st.presenca.get(p.id) || p, acao)) delete a.pend[p.id]; else a.pend[p.id] = acao;
}
function mandarAmizadesPend() {
  const a = eu.amizade;
  for (const [id, acao] of Object.entries(a?.pend || {})) if (mandarAmizade(st.presenca.get(id), acao)) { delete a.pend[id]; salvarEmBreve(); }
}
function recusarAmizade(p) {
  mandarOuGuardar(p, 'recusar');
  tirarDe(eu.amizade.rec, p.id);
  mudouAmizade();
}
/** Cancelar o pedido enviado ou desfazer a amizade (some dos dois lados). */
async function desfazerAmizade(p) {
  if (ehAmigo(p.id) && !(await confirmar('Desfazer amizade?', `${p.nome || nomeDe(p.id)} deixa de ser seu amigo.`, 'Desfazer'))) return;
  mandarOuGuardar(p, 'desfazer');
  tirarDe(eu.amizade.amigos, p.id); tirarDe(eu.amizade.env, p.id);
  mudouAmizade();
}

function receberAmizade(m) {
  const id = m.de, a = eu.amizade;
  if (m.acao === 'pedir') {
    delete a.pend?.[id]; // pediu de novo depois: vale o pedido novo
    if (ehAmigo(id)) { mandarAmizade(st.presenca.get(id), 'aceitar'); return; } // ela perdeu o registro: confirma de novo
    if (a.env.includes(id)) { aceitarAmizade(st.presenca.get(id)); return; } // os dois pediram
    if (a.rec.includes(id)) { anotarNome(id); salvarEmBreve(); return; }
    if (a.rec.length >= 50) return; // pedidos demais esperando
    a.rec.push(id); anotarNome(id);
    aviso(`${nomeDe(id)} quer ser seu amigo.`);
    som('msg');
  } else if (m.acao === 'aceitar') {
    if (!a.env.includes(id)) return; // só vale se eu pedi
    tirarDe(a.env, id); tirarDe(a.rec, id);
    if (!ehAmigo(id)) a.amigos.push(id);
    aviso(`${nomeDe(id)} aceitou seu pedido de amizade.`, 'ok');
  } else if (m.acao === 'recusar') tirarDe(a.env, id);
  else if (m.acao === 'desfazer') { tirarDe(a.amigos, id); tirarDe(a.env, id); tirarDe(a.rec, id); }
  else return;
  mudouAmizade();
}

// ------------------------------------------------------------ amigos em comum
function pedirAmigosEmComum(p) {
  // só entre amigos: antes a lista inteira ia para qualquer um cujo cartão você abrisse
  if (!p?.porta || !eu.amizade.amigos.length || !ehAmigo(p.id)) return;
  enviarDireto(p.ip, p.porta, { tipo: 'amigos-comum', ids: eu.amizade.amigos.slice(-AMIZADE_MAX) });
}
function receberAmigosEmComum(m, ip) {
  if (m.tipo === 'amigos-comum') {
    if (!ehAmigo(m.de)) return; // quem não é amigo não descobre seus amigos mandando uma lista de ids
    const deles = new Set((Array.isArray(m.ids) ? m.ids : []).filter(idOk).slice(0, AMIZADE_MAX));
    enviarDireto(ip, Number(m.porta) | 0, { tipo: 'amigos-comum-r', ids: eu.amizade.amigos.filter((x) => deles.has(x)) });
    return;
  }
  // resposta: só guarda o que também é meu amigo (a outra ponta não consegue inventar)
  st.amigosComum ||= new Map();
  st.amigosComum.set(m.de, (Array.isArray(m.ids) ? m.ids : []).filter((x) => idOk(x) && ehAmigo(x)).slice(0, AMIZADE_MAX));
  const c = $('cartao-perfil');
  if (!c.classList.contains('oculto') && c._pessoa?.id === m.de) c._pessoa && abrirCartaoPerfil(c._pessoa, c._ancora, true);
}

/** Pedido recebido: Aceitar e Recusar no corpo do cartão. */
function botoesAmizade(p) {
  if (!eu.amizade.rec.includes(p.id)) return [];
  const b = (txt, cls, acao) => { const x = el('button', 'btn' + cls, txt); x.onclick = (e) => { e.stopPropagation(); acao(); }; return x; };
  return [b('Aceitar', ' primario', () => aceitarAmizade(p)), b('Recusar', '', () => recusarAmizade(p))];
}
/** Ícones no canto do banner: adicionar amigo / pedido enviado, e o menu da pessoa. Amigo não ganha botão. */
function iconesCartao(p) {
  const box = el('div', 'perfil-icones'), a = eu.amizade;
  const ic = (nome, dica, acao, cls = '') => { const x = el('button', 'perfil-ic' + cls); x.type = 'button'; x.append(icone(nome)); x.dataset.dica = dica; x.setAttribute('aria-label', dica); x.onclick = (e) => { e.stopPropagation(); acao(x); }; box.append(x); };
  if (!ehAmigo(p.id) && !a.rec.includes(p.id)) {
    if (a.env.includes(p.id)) ic('relogio', 'Pedido enviado', () => desfazerAmizade(p), ' pendente');
    else if (!p.offline) ic('pessoaMais', 'Adicionar amigo', () => pedirAmizade(p));
  }
  if (!p.offline && p.porta && !(st.sala && p.sala === st.sala)) ic('telefone', 'Chamar', () => { fecharCartaoPerfil(); chamar(p); });
  if (!p.offline && p.sala && !p.privada && p.sala !== st.sala) ic('altoFalante', 'Entrar no ' + (p.salaNome || p.sala), () => { fecharCartaoPerfil(); entrarSala(p.sala, p.salaNome || p.sala); });
  ic('mais3', 'Mais', (x) => { const r = x.getBoundingClientRect(); menuPessoa({ x: r.left, y: r.bottom + 6 }, p.id, x); });
  return box;
}
function linhaAmigosEmComum(p) {
  const l = st.amigosComum?.get(p.id);
  if (!l?.length) return null;
  const s = el('span', 'perfil-comum', l.length === 1 ? '1 amigo em comum' : l.length + ' amigos em comum');
  s.dataset.dica = l.map(nomeDe).join(', ');
  return s;
}

/** Pedidos recebidos, no topo da lista de online. */
function renderPedidosAmizade() {
  const ul = $('lista-pessoas');
  let box = $('pedidos-amizade');
  const rec = eu.amizade.rec;
  const chave = rec.join() + '|' + rec.map((id) => (st.presenca.get(id) ? 1 : 0)).join('');
  if (box?._chave === chave) return;
  if (!rec.length) { box?.remove(); return; }
  // embaixo da coluna (no topo brigava com a setinha de recolher)
  if (!box) { box = el('div', 'pedidos-amizade'); box.id = 'pedidos-amizade'; ul.closest('.cheia').append(box); }
  box._chave = chave;
  // um cartão só; os outros pedidos ficam empilhados atrás dele
  const itens = [el('span', 'rotulo-secao', rec.length > 1 ? `Pedidos de amizade · ${rec.length}` : 'Pedidos de amizade')];
  box.dataset.pilha = Math.min(rec.length, 3);
  for (const id of rec.slice(0, 1)) {
    const p = st.presenca.get(id) || { id, nome: nomeDe(id), cor: eu.conhecidos[id]?.cor, offline: true };
    const linha = el('div', 'pedido-amizade');
    const nome = el('span', 'nome'); nome.textContent = p.nome;
    const ok = el('button', 'gota pequena'); ok.type = 'button'; ok.append(icone('check')); ok.dataset.dica = p.offline ? 'Offline' : 'Aceitar'; ok.setAttribute('aria-label', 'Aceitar'); ok.disabled = !!p.offline; ok.onclick = () => aceitarAmizade(p);
    const nao = el('button', 'gota pequena'); nao.type = 'button'; nao.append(icone('fechar')); nao.dataset.dica = 'Recusar'; nao.setAttribute('aria-label', 'Recusar'); nao.onclick = () => recusarAmizade(p);
    linha.append(avatar(p, 'p'), nome, ok, nao);
    itens.push(linha);
  }
  box.replaceChildren(...itens);
}

/** Tela das Mensagens sem conversa aberta: a lista de amigos (online primeiro). */
function renderListaAmigos() {
  const box = $('msgs-vazio');
  const ids = eu.amizade.amigos;
  for (const id of ids) anotarNome(id); // amigo de outro servidor: o nome fica guardado para quando ele estiver offline
  const pessoas = ids.map((id) => st.presenca.get(id) || { id, nome: nomeDe(id), cor: eu.conhecidos[id]?.cor, fotoId: eu.conhecidos[id]?.fotoId, offline: true, visto: eu.conhecidos[id]?.visto });
  const chave = JSON.stringify(pessoas.map((p) => [p.id, p.nome, p.offline, p.status, p.sala, p.fotoId, !!fotoDe(p)]));
  if (box._chave === chave) return;
  box._chave = chave;
  box.classList.add('com-amigos');
  const on = pessoas.filter((p) => !p.offline).sort((a, b) => a.nome.localeCompare(b.nome));
  const off = pessoas.filter((p) => p.offline).sort((a, b) => a.nome.localeCompare(b.nome));
  const lista = el('div', 'amigos-lista');
  const secao = (txt, l) => {
    if (!l.length) return;
    lista.append(el('span', 'rotulo-secao', `${txt} · ${l.length}`));
    for (const p of l) {
      const linha = el('div', 'amigo-linha' + (p.offline ? ' off' : ''));
      const w = el('span', 'av-wrap'); w.append(avatar(p, 'p')); if (!p.offline) w.append(pontoStatus(p.status));
      const txt2 = el('div', 'txt'); const n = el('b'); n.textContent = p.nome; pintarNome(n, p);
      txt2.append(n, el('span', 'sub', p.offline ? (p.visto ? vistoOff(p) : 'Offline') : linhaPessoa(p) || STATUS[p.status] || 'Disponível'));
      const bt = (ic, dica, acao) => { const b = el('button', 'gota'); b.type = 'button'; b.append(icone(ic)); b.dataset.dica = dica; b.setAttribute('aria-label', dica); b.onclick = (e) => { e.stopPropagation(); acao(); }; return b; };
      linha.append(w, txt2, bt('balao', 'Mensagem', () => abrirDm(p.id)));
      if (!p.offline && !(st.sala && p.sala === st.sala)) linha.append(bt('telefone', 'Chamar', () => chamar(p)));
      linha.onclick = () => abrirDm(p.id);
      linha.oncontextmenu = (e) => { e.preventDefault(); menuPessoa({ x: e.clientX, y: e.clientY }, p.id, linha); };
      lista.append(linha);
    }
  };
  secao('Online', on); secao('Offline', off);
  if (!ids.length) lista.append(estadoVazio('pessoas', 'Nenhum amigo ainda', 'pequeno'));
  const cab = el('div', 'amigos-cab'); cab.append(icone('pessoa'), el('h2', '', 'Amigos'));
  // adicionar pelo nome de usuário: acha a pessoa em qualquer servidor da rede
  const add = el('input', 'amigos-add'); add.placeholder = 'Adicionar pelo @nome de usuário'; add.maxLength = 33; add.setAttribute('aria-label', add.placeholder);
  add.onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    const tag = add.value.trim().replace(/^@/, '').toLowerCase();
    if (!tag) return;
    const p = [...st.presenca.values()].find((x) => tagDe(x.id) === tag);
    if (!p) { aviso('Ninguém online com esse nome de usuário.', true); return; }
    if (ehAmigo(p.id)) { aviso('Vocês já são amigos.'); return; }
    add.value = '';
    pedirAmizade(p);
  };
  cab.append(add);
  box.replaceChildren(cab, lista);
}
