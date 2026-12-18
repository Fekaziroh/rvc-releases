'use strict';
// Emojis e sons do servidor (soundboard): de todo mundo do servidor, sem servidor central.
// Cada PC guarda a lista do servidor (eu.pacotes[srv]) e os arquivos na pasta de anexos. A lista passa de PC em PC:
// o anúncio leva a versão (o maior ts), quem tem versão diferente pede a lista e junta (o mais novo de cada item vale;
// item apagado fica como "x" para não voltar). Os arquivos vêm pela mesma porta dos anexos.

const PK_EMOJIS = 60, PK_SONS = 40, PK_APAGADOS = 200;
const EMOJI_MAX = 256 * 1024, SOM_MAX = 1024 * 1024, SOM_SEG = 8;
const RE_ARQ_PK = /^[0-9a-f]{32}\.(webp|png|gif|mp3|ogg|wav|m4a|webm)$/;
const RE_NOME_EMOJI = /^[a-z0-9_]{2,24}$/;
/** Emoji do servidor dentro do texto da mensagem: <:nome:arquivo> (quem recebe vê a imagem mesmo sem ser do servidor). */
const RE_TOKEN_EMOJI = /<:([a-z0-9_]{2,24}):([0-9a-f]{32}\.(?:webp|png|gif))>/g;

const idSrvPk = (x) => x === 'geral' || idServidorOk(x);
/** Sou do servidor? (o Geral é de todo mundo da rede) */
const souDoSrv = (srv) => srv === 'geral' || !!srvExtra(srv);
function itemPkValido(o) {
  if (!o || typeof o !== 'object' || !/^[0-9a-f]{12}$/.test(o.id || '') || !['e', 's'].includes(o.t) || !idOk(o.por) || !tsValido(Number(o.ts))) return null;
  const it = { id: o.id, t: o.t, por: o.por, ts: Number(o.ts) };
  if (typeof o.sig === 'string' && o.sig.length <= 120) it.sig = o.sig;
  if (o.x === 1) { it.x = 1; return it; }
  const n = texto(o.n, 24).trim();
  if (o.t === 'e' ? !RE_NOME_EMOJI.test(n) : !n) return null;
  if (!RE_ARQ_PK.test(o.a || '')) return null;
  if (o.t === 'e' && !/\.(webp|png|gif)$/.test(o.a)) return null;
  const tam = Number(o.tam);
  if (!Number.isInteger(tam) || tam <= 0 || tam > (o.t === 'e' ? EMOJI_MAX : SOM_MAX)) return null;
  return Object.assign(it, { n, a: o.a, tam });
}
// Cada item vai assinado por quem o fez (o "por"): sem isso, qualquer um da rede trocava ou apagava o emoji
// de outra pessoa só escrevendo o id dela no item.
const textoItemPk = (srv, i) => JSON.stringify(['pk', srv, i.id, i.t, i.por, i.ts, i.x ? 1 : 0, i.n || '', i.a || '', i.tam || 0]);
async function assinarMeusPk(srv) {
  if (!minhaChave) return;
  for (const i of eu.pacotes?.[srv]?.itens || []) {
    if (i.por !== eu.id || i.sig) continue;
    try { i.sig = b64(new Uint8Array(await crypto.subtle.sign(ASSIN, minhaChave, new TextEncoder().encode(textoItemPk(srv, i))))); } catch {}
  }
}
/** Assinatura confere? Sem assinatura: só de quem ainda não tem chave conhecida (versão antiga). */
async function itemPkConfere(srv, i) {
  const pk = pkDe(i.por);
  if (!i.sig) return !pk;
  if (!pk) return false;
  try { return await crypto.subtle.verify(ASSIN, await chaveDe(i.por), deb64(i.sig), new TextEncoder().encode(textoItemPk(srv, i))); } catch { return false; }
}
function pacoteDe(srv) {
  if (!eu.pacotes || typeof eu.pacotes !== 'object') eu.pacotes = {};
  return (eu.pacotes[srv] ||= { itens: [] });
}
const versaoPk = (srv) => Math.max(0, ...(eu.pacotes?.[srv]?.itens || []).map((i) => i.ts));
const vivosPk = (srv, t) => (eu.pacotes?.[srv]?.itens || []).filter((i) => !i.x && (!t || i.t === t));
/** Carregar o perfil: só o que é válido, e só de servidores de que ainda sou. */
function validarPacotes() {
  const o = eu.pacotes && typeof eu.pacotes === 'object' ? eu.pacotes : {};
  eu.pacotes = {};
  for (const [srv, p] of Object.entries(o)) {
    if (!idSrvPk(srv) || !souDoSrv(srv)) continue;
    eu.pacotes[srv] = { itens: (Array.isArray(p?.itens) ? p.itens : []).map(itemPkValido).filter(Boolean) };
    arrumarPk(srv);
  }
  if (!Number.isFinite(eu.volSoundboard)) eu.volSoundboard = 70;
}
/** Limites: os mais novos de cada tipo ficam; apagados antigos (60 dias) saem. */
function arrumarPk(srv) {
  const p = pacoteDe(srv), limite = Date.now() - 60 * 864e5;
  const ord = [...p.itens].sort((a, b) => b.ts - a.ts);
  const e = ord.filter((i) => !i.x && i.t === 'e').slice(0, PK_EMOJIS), s = ord.filter((i) => !i.x && i.t === 's').slice(0, PK_SONS);
  const x = ord.filter((i) => i.x && i.ts > limite).slice(0, PK_APAGADOS);
  p.itens = [...e, ...s, ...x];
}
/** Para o anúncio: a versão da lista de cada servidor meu que tem alguma coisa. */
function pacotesParaAnunciar() {
  const o = {};
  for (const srv of Object.keys(eu.pacotes || {})) { const v = versaoPk(srv); if (v) o[srv === 'geral' ? 'g' : srv] = v; }
  return Object.keys(o).length ? o : undefined;
}
/** Chegou um anúncio: se a lista dessa pessoa é diferente da minha num servidor nosso, pede a dela. */
const pkPedidos = new Map();
function verPacotes(xp, p) {
  if (!p?.porta || p.teste) return;
  const deles = xp && typeof xp === 'object' ? xp : {};
  for (const [k, v] of Object.entries(deles).slice(0, 12)) {
    const srv = k === 'g' ? 'geral' : k;
    if (!idSrvPk(srv) || !souDoSrv(srv) || !doServidor(p, srv) || !tsValido(Number(v)) || Number(v) === versaoPk(srv)) continue;
    const chave = p.id + '|' + srv;
    if (Date.now() - (pkPedidos.get(chave) || 0) < 30000) continue;
    pkPedidos.set(chave, Date.now());
    enviarDireto(p.ip, p.porta, { tipo: 'pacote-pedir', srv });
  }
}
async function enviarPacote(ip, porta, pres, srv) {
  if (!idSrvPk(srv) || !souDoSrv(srv) || !doServidor(pres, srv)) return;
  await assinarMeusPk(srv);
  const itens = eu.pacotes?.[srv]?.itens || [];
  if (itens.length) enviarDireto(ip, porta, { tipo: 'pacote', srv, itens });
}
/** Lista de outro membro: junta com a minha (o mais novo de cada item vale) e baixa os arquivos que faltam. */
async function receberPacote(m, pres) {
  const srv = m.srv;
  if (!idSrvPk(srv) || !souDoSrv(srv) || !doServidor(pres, srv) || !Array.isArray(m.itens)) return;
  // confere as assinaturas antes de mexer na lista (a lista pode mudar enquanto isso: por isso a leitura é depois)
  const recebidos = [];
  for (const o of m.itens.slice(0, PK_EMOJIS + PK_SONS + PK_APAGADOS)) {
    const it = itemPkValido(o);
    if (!it) continue;
    // assinatura que não confere: fora. Sem assinatura: só item novo (trocar ou apagar um que já existe pede a assinatura)
    const ok = await itemPkConfere(srv, it);
    if (!ok && it.sig) continue;
    recebidos.push([it, ok]);
  }
  const p = pacoteDe(srv), marca = () => p.itens.map((i) => i.id + ':' + i.ts).sort().join();
  const antes = marca();
  const meus = new Map(p.itens.map((i) => [i.id, i]));
  for (const [it, assinado] of recebidos) {
    const ja = meus.get(it.id);
    if (ja && it.ts <= ja.ts) continue;
    if (ja && !assinado) continue;
    // trocar ou apagar o item de outra pessoa: só quem pode mexer no servidor (antes qualquer um da rede conseguia)
    if (ja && it.por !== ja.por && !podeNoServidor(srv, 'servidor', it.por)) continue;
    meus.set(it.id, it);
  }
  p.itens = [...meus.values()];
  arrumarPk(srv);
  if (marca() === antes) return;
  salvarEmBreve(); anunciar();
  baixarFaltandoPk(srv, pres);
  renderPacotesAbertos(); auditoriaPkMudou();
}
/** Arquivos que ainda não estão neste PC: baixa de quem mandou a lista (um de cada vez). */
async function baixarFaltandoPk(srv, pres) {
  for (const it of vivosPk(srv)) await garantirArquivoPk(it.a, [pres]);
}
const pkBaixando = new Map();
/** O arquivo está aqui? Se não, tenta baixar de quem pode ter (as fontes dadas e os membros do servidor online). */
function garantirArquivoPk(a, fontes = [], srv = null) {
  if (!RE_ARQ_PK.test(a || '')) return Promise.resolve(false);
  if (temAnexo.get(a) > 0) return Promise.resolve(true);
  if (pkBaixando.has(a)) return pkBaixando.get(a);
  const tarefa = (async () => {
    const t = await invoke('anexo_tem', { nome: a }).catch(() => null);
    if (t) { temAnexo.set(a, t); return true; }
    // o tamanho anunciado na lista: quem serve o arquivo não pode mandar mais do que isso
    const tam = Math.max(0, ...Object.values(eu.pacotes || {}).flatMap((pk) => pk?.itens || []).filter((i) => i.a === a).map((i) => i.tam || 0)) || (/\.(webp|png|gif)$/.test(a) ? EMOJI_MAX : SOM_MAX); // fora da lista (emoji numa mensagem): o teto do tipo
    const membros = srv ? [...st.presenca.values()].filter((p) => doServidor(p, srv)) : [];
    const lista = [...new Map([...fontes, ...membros].filter((p) => p?.porta && p.ip && !p.ip.includes(':')).map((p) => [p.id, p])).values()].slice(0, 6);
    for (const p of lista) {
      try { const n = await invoke('anexo_baixar', { ip: p.ip, porta: p.porta, nome: a, maximo: tam }); temAnexo.set(a, n); return true; } catch {}
    }
    return false;
  })();
  pkBaixando.set(a, tarefa);
  tarefa.finally(() => setTimeout(() => pkBaixando.delete(a), 60000));
  return tarefa;
}
/** Pode tirar esse item? Quem subiu, e quem edita o servidor. */
function podeTirarPk(srv, it) {
  if (it.por === eu.id) return true;
  const v = st.srv; st.srv = srv;
  try { return pode('servidor'); } finally { st.srv = v; }
}
function mudarPk(srv, f) {
  f(pacoteDe(srv));
  arrumarPk(srv);
  salvarEmBreve(); anunciar();
  // manda a lista nova para os membros online na hora (sem esperar o próximo anúncio)
  for (const p of st.presenca.values()) if (p.porta && !p.teste && doServidor(p, srv)) enviarPacote(p.ip, p.porta, p, srv);
  renderPacotesAbertos(); auditoriaPkMudou();
}
/** Emoji ou som novo (ou tirado): o registro de auditoria aberto mostra na hora. */
function auditoriaPkMudou() { if ($('dlg-servidor')?.open && typeof secSrv !== 'undefined' && secSrv === 'auditoria') renderCfgServidor(); }
function tirarPk(srv, it) {
  mudarPk(srv, (p) => { const i = p.itens.find((x) => x.id === it.id); if (i) { delete i.n; delete i.a; delete i.tam; delete i.sig; i.x = 1; i.ts = Math.max(Date.now(), i.ts + 1); i.por = eu.id; } });
}
const idPk = () => hex(6);
let renderPacotesAbertos = () => {};

// ------------------------------------------------------------ emojis do servidor
/** Servidor de onde vêm os emojis numa conversa: o do canal; nas privadas, o servidor aberto. */
const srvDaConv = (conv) => (conv?.startsWith('s:') ? servidorDoCanal(conv.slice(2)) : st.srv || 'geral');
/** Emojis que valem aqui: os do servidor primeiro, depois os dos outros servidores meus. */
function emojisPara(srv) {
  const vistos = new Set(), l = [];
  for (const s of [srv, 'geral', ...eu.servidores.map((e) => e.id)]) for (const it of vivosPk(s, 'e')) if (!vistos.has(it.n)) { vistos.add(it.n); l.push({ ...it, srv: s }); }
  return l;
}
/** Antes de mandar: :nome: de um emoji do servidor vira <:nome:arquivo>. */
function trocarEmojisSrv(txt, conv) {
  if (!txt.includes(':')) return txt;
  const mapa = new Map(emojisPara(srvDaConv(conv)).map((e) => [e.n, e.a]));
  if (!mapa.size) return txt;
  return txt.replace(/(<:[a-z0-9_]{2,24}:[0-9a-f.a-z]+>)|:([a-z0-9_]{2,24}):/g, (tudo, token, n) => (token ? token : mapa.has(n) ? `<:${n}:${mapa.get(n)}>` : tudo));
}
/** Texto para mostrar em lista, aviso e citação: o emoji fica :nome:. */
const semTokensEmoji = (t) => (typeof t === 'string' ? t.replace(RE_TOKEN_EMOJI, ':$1:') : t);
/** Coloca um pedaço de texto em p, com os emojis do servidor como imagem. resto(p, pedaço) cuida do texto comum. */
function textoComEmojisSrv(p, t, resto, de) {
  if (!t.includes('<:')) { resto(p, t); return 0; }
  let i = 0, n = 0;
  for (const m of t.matchAll(RE_TOKEN_EMOJI)) {
    if (m.index > i) resto(p, t.slice(i, m.index));
    p.append(imgEmojiSrv(m[1], m[2], de));
    n++;
    i = m.index + m[0].length;
  }
  if (i < t.length) resto(p, t.slice(i));
  return n;
}
function imgEmojiSrv(nome, a, de) {
  const img = el('img', 'emoji-srv');
  img.alt = `:${nome}:`; img.dataset.dica = `:${nome}:`; img.draggable = false; img.loading = 'lazy';
  const por = de && st.presenca.get(de);
  img.onerror = () => {
    if (img._tentou) return;
    img._tentou = true;
    temAnexo.delete(a); // o arquivo pode ter sido apagado (limpeza de anexos): baixa de novo
    garantirArquivoPk(a, por ? [por] : [], st.srv).then((ok) => { if (ok) img.src = urlAnexo(a) + '?' + Date.now(); });
  };
  img.src = urlAnexo(a);
  return img;
}
/** Aba "Servidor" do seletor de emojis: a grade e o botão de adicionar. */
function itensEmojiSrv(srv, escolher, depois) {
  const l = emojisPara(srv).map((it) => {
    const b = el('button', 'emoji-b emoji-b-srv'); b.type = 'button'; b.title = `:${it.n}:`;
    b.append(imgEmojiSrv(it.n, it.a));
    b.onclick = () => escolher(`:${it.n}:`);
    b.oncontextmenu = (e) => {
      e.preventDefault(); e.stopPropagation();
      UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ rotulo: `:${it.n}:` }, podeTirarPk(it.srv, it) ? { texto: 'Remover emoji', perigo: true, acao: () => { tirarPk(it.srv, it); depois(); } } : null]);
    };
    return b;
  });
  if (souDoSrv(srv) && vivosPk(srv, 'e').length < PK_EMOJIS) {
    const mais = el('button', 'emoji-b emoji-mais'); mais.type = 'button'; mais.title = 'Adicionar emoji'; mais.setAttribute('aria-label', 'Adicionar emoji');
    mais.append(icone('mais'));
    mais.onclick = () => adicionarEmojiSrv(srv, depois);
    l.push(mais);
  }
  return l;
}
function adicionarEmojiSrv(srv, depois) {
  const inp = el('input'); inp.type = 'file'; inp.accept = 'image/png,image/webp,image/gif,image/jpeg';
  inp.onchange = async () => {
    const arq = inp.files[0];
    if (!arq) return;
    const sugestao = (arq.name || '').replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
    let bytes, ext;
    if (arq.type === 'image/gif' && arq.size <= EMOJI_MAX) { bytes = new Uint8Array(await arq.arrayBuffer()); ext = 'gif'; } // GIF pequeno fica animado
    else {
      if (arq.size > 15 * 1024 * 1024) { aviso('Imagem grande demais.', true); return; }
      let bmp;
      try { bmp = await createImageBitmap(arq); } catch { aviso('Não foi possível abrir a imagem.', true); return; }
      const cv = await editarImagem(bmp, { quadrado: true, titulo: 'Novo emoji', botao: 'Criar', saida: 128 });
      bmp.close();
      if (!cv) return;
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.9));
      bytes = new Uint8Array(await blob.arrayBuffer()); ext = 'webp';
    }
    if (bytes.length > EMOJI_MAX) { aviso('Emoji grande demais (máximo 256 KB).', true); return; }
    const nome = await pedirNomePk('Nome do emoji', sugestao.length >= 2 ? sugestao : 'emoji', true, srv);
    if (!nome) return;
    try {
      const a = await invoke('anexo_gravar', bytes, { headers: { 'x-ext': ext } });
      temAnexo.set(a, bytes.length);
      mudarPk(srv, (p) => p.itens.push({ id: idPk(), t: 'e', n: nome, a, tam: bytes.length, por: eu.id, ts: Date.now() }));
      depois?.();
    } catch (e) { aviso('Não foi possível adicionar o emoji.', true); registrar('erro', 'emoji do servidor: ' + e); }
  };
  inp.click();
}
/** Janelinha de nome (emoji: só letras minúsculas, números e _; sem repetir no servidor). */
function pedirNomePk(titulo, inicial, emoji, srv) {
  return new Promise((pronto) => {
    const dlg = el('dialog', 'dlg-pequeno'), f = el('form', 'dlg'); f.method = 'dialog';
    const inp = el('input'); inp.maxLength = 24; inp.value = inicial; inp.autocomplete = 'off'; inp.spellcheck = false;
    const rot = el('label', '', 'Nome '); rot.append(inp);
    const erro = el('span', 'tag-erro');
    const ok = el('button', 'btn primario', 'Adicionar'); ok.value = 'ok';
    const cancelar = el('button', 'btn', 'Cancelar'); cancelar.type = 'button'; cancelar.onclick = () => dlg.close('cancelar');
    const acoes = el('div', 'acoes'); acoes.append(cancelar, ok);
    f.append(el('h2', '', titulo), rot, erro, acoes);
    dlg.append(f);
    document.body.append(dlg);
    const ler = () => (emoji ? inp.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') : inp.value.trim());
    if (emoji) inp.oninput = () => { const v = ler(); if (v !== inp.value) inp.value = v; erro.textContent = ''; };
    f.onsubmit = (e) => {
      const v = ler();
      if (emoji && !RE_NOME_EMOJI.test(v)) { e.preventDefault(); erro.textContent = 'De 2 a 24 letras, números ou _'; return; }
      if (!v) { e.preventDefault(); return; }
      if (emoji && vivosPk(srv, 'e').some((x) => x.n === v)) { e.preventDefault(); erro.textContent = 'Já existe um emoji com esse nome'; }
    };
    dlg.onclose = () => { const v = dlg.returnValue === 'ok' ? ler() : null; dlg.remove(); pronto(v || null); };
    dlg.showModal();
    inp.select();
  });
}

// ------------------------------------------------------------ soundboard
/** Servidor dos sons na chamada: o da sala; numa chamada privada, o servidor aberto. */
const srvDosSons = () => (st.sala && !st.privada ? st.salaSrv || 'geral' : st.srv || 'geral');
const tocandoPk = new Set();
let ultimoSomPk = 0;
const somEmPk = new Map();
async function tocarArquivoPk(a, vol) {
  if (st.surdo || tocandoPk.size >= 3) return;
  const au = new Audio(urlAnexo(a));
  tocandoPk.add(au); // antes da espera: vários chegando juntos passavam todos pelo limite de 3
  au.volume = Math.max(0, Math.min(1, vol / 100));
  try { if (eu.saida) await au.setSinkId(eu.saida); } catch {}
  const fim = () => tocandoPk.delete(au);
  au.onended = fim; au.onerror = () => { temAnexo.delete(a); fim(); };
  setTimeout(() => { au.pause(); fim(); }, (SOM_SEG + 1) * 1000);
  au.play().catch(fim);
}
/** Toca para todo mundo da chamada (e para mim). */
function tocarSomPk(srv, it) {
  if (!st.sala || Date.now() - ultimoSomPk < 1200) return;
  ultimoSomPk = Date.now();
  tocarArquivoPk(it.a, eu.volSoundboard);
  for (const par of st.pares.values()) {
    const p = st.presenca.get(par.id);
    if (p?.porta) enviarDireto(p.ip, p.porta, { tipo: 'som-tocar', srv, id: it.id });
  }
}
/** Alguém da minha chamada tocou um som: só toca se o som é da lista do servidor (nada de arquivo qualquer). */
function receberSomPk(m, pres) {
  if (!st.sala || pres.sala !== st.sala || !idSrvPk(m.srv) || !st.pares.has(pres.id)) return;
  if (Date.now() - (somEmPk.get(pres.id) || 0) < 1000) return; // um som por segundo de cada pessoa
  somEmPk.set(pres.id, Date.now());
  const it = vivosPk(m.srv, 's').find((i) => i.id === m.id);
  if (!it) return;
  const t0 = Date.now();
  garantirArquivoPk(it.a, [pres], m.srv).then((ok) => { if (ok && Date.now() - t0 < 4000) tocarArquivoPk(it.a, eu.volSoundboard); });
}
function adicionarSomPk(srv, depois) {
  const inp = el('input'); inp.type = 'file'; inp.accept = 'audio/mpeg,audio/ogg,audio/wav,audio/x-wav,audio/mp4,audio/webm,.mp3,.ogg,.wav,.m4a,.webm';
  inp.onchange = async () => {
    const arq = inp.files[0];
    if (!arq) return;
    if (arq.size > SOM_MAX) { aviso('Som grande demais (máximo 1 MB).', true); return; }
    const ext = ((arq.name || '').match(/\.([a-z0-9]{2,4})$/i)?.[1] || '').toLowerCase();
    if (!['mp3', 'ogg', 'wav', 'm4a', 'webm'].includes(ext)) { aviso('Use MP3, OGG, WAV, M4A ou WEBM.', true); return; }
    const bytes = new Uint8Array(await arq.arrayBuffer());
    let dur = 0;
    try { const ctx = new OfflineAudioContext(1, 1, 44100); dur = (await ctx.decodeAudioData(bytes.slice().buffer)).duration; } catch { aviso('Não foi possível abrir o som.', true); return; }
    if (dur > SOM_SEG + 0.5) { aviso(`Som longo demais (máximo ${SOM_SEG} s).`, true); return; }
    const nome = await pedirNomePk('Nome do som', (arq.name || 'Som').replace(/\.[^.]+$/, '').slice(0, 24), false, srv);
    if (!nome) return;
    try {
      const a = await invoke('anexo_gravar', bytes, { headers: { 'x-ext': ext } });
      temAnexo.set(a, bytes.length);
      mudarPk(srv, (p) => p.itens.push({ id: idPk(), t: 's', n: nome, a, tam: bytes.length, por: eu.id, ts: Date.now() }));
      depois?.();
    } catch (e) { aviso('Não foi possível adicionar o som.', true); registrar('erro', 'som do servidor: ' + e); }
  };
  inp.click();
}
let painelSons = null;
function fecharSons() { const p = painelSons; painelSons = null; if (p) someAnimado(p, true); }
document.addEventListener('pointerdown', (e) => { if (painelSons && !painelSons.contains(e.target) && !e.target.closest('#btn-sons') && !e.target.closest('dialog')) fecharSons(); }, true);
// (o preventDefault também segura o Esc da sala, que recolhia a chamada; com o "Nome do som" aberto, o Esc é dele)
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && painelSons && !document.querySelector('dialog[open]')) { e.preventDefault(); e.stopPropagation(); fecharSons(); } }, true);
function abrirSons(botao) {
  if (painelSons) { fecharSons(); return; }
  const srv = srvDosSons();
  const p = el('div', 'painel-sons');
  const grade = el('div', 'sons-grade');
  const vol = el('input', 'sons-vol'); vol.type = 'range'; vol.min = 0; vol.max = 100; vol.value = eu.volSoundboard; vol.setAttribute('aria-label', 'Volume dos sons');
  vol.oninput = () => { eu.volSoundboard = +vol.value; salvarEmBreve(); };
  const topo = el('div', 'sons-topo'); topo.append(el('b', '', 'Sons'), vol);
  const desenhar = () => {
    const itens = vivosPk(srv, 's').sort((a, b) => a.ts - b.ts).map((it) => {
      const b = el('button', 'som-b', it.n); b.type = 'button';
      b.onclick = () => {
        if (!st.sala) { aviso('Entre numa chamada para tocar.'); return; }
        garantirArquivoPk(it.a, [], srv).then((ok) => (ok ? tocarSomPk(srv, it) : aviso('Som ainda não chegou.', true)));
        UI.animar(b, [{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 220, easing: UI.SUAVE });
      };
      b.oncontextmenu = (e) => {
        e.preventDefault(); e.stopPropagation();
        UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ texto: 'Ouvir só para mim', acao: () => garantirArquivoPk(it.a, [], srv).then((ok) => ok && tocarArquivoPk(it.a, eu.volSoundboard)) },
          podeTirarPk(srv, it) ? { texto: 'Remover som', perigo: true, acao: () => tirarPk(srv, it) } : null]);
      };
      return b;
    });
    if (vivosPk(srv, 's').length < PK_SONS) {
      const mais = el('button', 'som-b som-mais'); mais.type = 'button'; mais.append(icone('mais'), el('span', '', 'Adicionar'));
      mais.onclick = () => adicionarSomPk(srv, desenhar);
      itens.push(mais);
    }
    grade.replaceChildren(...itens);
  };
  renderPacotesAbertos = () => { if (painelSons === p) desenhar(); if (typeof painelEmoji !== 'undefined' && painelEmoji?._redesenharSrv) painelEmoji._redesenharSrv(); };
  desenhar();
  p.append(topo, grade);
  document.body.append(p);
  painelSons = p;
  const r = botao.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  p.style.top = Math.max(8, r.top - h - 10) + 'px';
  UI.animar(p, [{ opacity: 0, transform: 'translateY(6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: UI.SUAVE });
}
renderPacotesAbertos = () => { if (typeof painelEmoji !== 'undefined' && painelEmoji?._redesenharSrv) painelEmoji._redesenharSrv(); };
