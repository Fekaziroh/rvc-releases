'use strict';
// Nome de usuário (@tag): único no grupo e fixo; o nome que aparece (apelido) continua livre.
// Sem servidor: cada um assina a sua tag com a chave das mensagens (assinatura.js), todo mundo repassa as que
// conhece no anúncio e, se duas pessoas pegarem a mesma, fica com quem pegou primeiro (o outro escolhe de novo).
// Cada pessoa só tem uma: uma segunda tag do mesmo id, mais nova, é ignorada.

const TAG_MIN = 3, TAG_MAX = 20, TAG_NOVA = 12, TAGS_MAX = 500, TAGS_POR_ANUNCIO = 6;
const tagValida = (t) => typeof t === 'string' && new RegExp(`^[a-z0-9_.]{${TAG_MIN},${TAG_MAX}}$`).test(t) && !/^\.|\.$|\.\./.test(t);
const tsValido = (ts) => Number.isFinite(ts) && ts > 1.7e12 && ts < Date.now() + 86400000;
const textoTag = (id, t, ts) => JSON.stringify(['rvc-tag', id, t, ts]);
/** Do jeito que a pessoa digitou para o formato da tag ("Ana Souza" -> "ana_souza"). */
const normalizarTag = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, '_').replace(/[^a-z0-9_.]/g, '').slice(0, TAG_NOVA); // tags antigas de até 20 continuam valendo

let tagGiro = 0;
const tagPorId = new Map(); // id -> tag (índice de eu.tags)
function indexarTags() {
  tagPorId.clear();
  for (const [t, e] of Object.entries(eu.tags)) tagPorId.set(e.id, t);
}
function tagsValidas(o) {
  const r = {};
  if (!o || typeof o !== 'object') return r;
  for (const [t, e] of Object.entries(o).slice(0, TAGS_MAX)) {
    if (tagValida(t) && e && typeof e.id === 'string' && e.id.length <= 64 && tsValido(e.ts) && typeof e.sig === 'string' && e.sig.length <= 200) r[t] = { id: e.id, ts: e.ts, sig: e.sig };
  }
  return r;
}
function prepararTags() {
  eu.tags = tagsValidas(eu.tags);
  if (eu.tag && !(tagValida(eu.tag.t) && tsValido(eu.tag.ts) && typeof eu.tag.sig === 'string')) eu.tag = null;
  if (eu.tag && !eu.tags[eu.tag.t]) eu.tags[eu.tag.t] = { id: eu.id, ts: eu.tag.ts, sig: eu.tag.sig };
  indexarTags();
}

/** A minha tag, se ela ainda é minha (alguém pode ter pegado a mesma antes, sem a gente saber). */
const minhaTag = () => (eu.tag && eu.tags[eu.tag.t]?.id === eu.id ? eu.tag.t : null);
const tagPerdida = () => !!eu.tag && !minhaTag();
const tagDe = (id) => (id === eu.id ? minhaTag() : tagPorId.get(id) || null);
/** id de quem tem essa tag (ou null). */
const donoDaTag = (t) => eu.tags[t]?.id || null;

/** Por que essa tag não dá (ou '' se dá). */
function problemaTag(t) {
  if (t.length < TAG_MIN) return `Mínimo de ${TAG_MIN} caracteres`;
  if (t.length > TAG_NOVA) return `Máximo de ${TAG_NOVA} caracteres`;
  if (!tagValida(t)) return 'Só letras, números, _ e .';
  const dono = donoDaTag(t);
  if (dono && dono !== eu.id) return 'Já está em uso';
  return '';
}

async function definirTag(bruto) {
  const t = normalizarTag(bruto);
  const erro = problemaTag(t);
  if (erro) return erro;
  if (minhaTag()) return 'Nome de usuário já definido';
  if (!minhaChave) await prepararAssinatura();
  if (!minhaChave) return 'Falha ao assinar. Tente de novo.';
  const ts = Date.now();
  const sig = b64(new Uint8Array(await crypto.subtle.sign(ASSIN, minhaChave, new TextEncoder().encode(textoTag(eu.id, t, ts)))));
  // a antiga (perdida para quem pegou antes) sai do índice
  if (eu.tag && eu.tags[eu.tag.t]?.id === eu.id) delete eu.tags[eu.tag.t];
  eu.tag = { t, ts, sig };
  eu.tags[t] = { id: eu.id, ts, sig };
  indexarTags();
  salvarEmBreve();
  anunciar();
  registrar('info', 'nome de usuário definido');
  return '';
}

/** O que vai no anúncio: a minha e algumas das outras que conheço (um pedaço diferente a cada vez). */
function tagsParaAnunciar() {
  const outras = Object.entries(eu.tags).filter(([t, e]) => e.id !== eu.id && (souCopiaTeste() || !st.presenca.get(e.id)?.teste));
  const n = outras.length, fatia = [];
  for (let i = 0; i < Math.min(TAGS_POR_ANUNCIO, n); i++) {
    const [t, e] = outras[(tagGiro + i) % n];
    fatia.push([t, e.id, e.ts, e.sig]);
  }
  tagGiro = n ? (tagGiro + TAGS_POR_ANUNCIO) % n : 0;
  const m = minhaTag();
  return { tag: m ? [m, eu.tag.ts, eu.tag.sig] : undefined, tags: fatia.length ? fatia : undefined };
}

/** Tags que chegaram num anúncio (a da pessoa e as que ela repassou). */
function receberTags(d) {
  const lista = [];
  if (Array.isArray(d.tag)) lista.push([d.tag[0], d.id, d.tag[1], d.tag[2]]);
  if (Array.isArray(d.tags)) lista.push(...d.tags.slice(0, TAGS_POR_ANUNCIO));
  for (const x of lista) if (Array.isArray(x)) aceitarTag(x[0], x[1], Number(x[2]), x[3]).catch(() => {});
}
/** Hora que vale para comparar: ninguém pega uma tag "antes" de este PC conhecer a chave da pessoa
 *  (sem isso, quem chegasse agora assinava com uma data antiga e tomava a tag de quem já tinha). */
const tsTag = (id, ts) => (id === eu.id ? ts : Math.max(ts, pkDesde(id) || 0));
const ganhaDe = (e, id, ts) => { const a = tsTag(e.id, e.ts), b = tsTag(id, ts); return a < b || (a === b && e.id < id); };
async function aceitarTag(t, id, ts, sig) {
  if (!tagValida(t) || typeof id !== 'string' || id.length > 64 || id === eu.id || !tsValido(ts) || typeof sig !== 'string' || sig.length > 200) return;
  const ja = eu.tags[t];
  if (ja && ja.id === id && ja.ts === ts) return; // já conhecida (não confere a assinatura de novo)
  if (ja && ganhaDe(ja, id, ts)) return; // quem pegou primeiro fica
  const outra = tagPorId.get(id);
  if (outra && outra !== t && tsTag(id, eu.tags[outra].ts) <= tsTag(id, ts)) return; // a pessoa já tem uma (mais antiga)
  // fora das cópias de teste, só de quem é do grupo (cópia de teste não deixa tag na lista dos outros)
  if (!souCopiaTeste() && (st.presenca.get(id)?.teste || !eu.conhecidos[id])) return;
  if (!ja && Object.keys(eu.tags).length >= TAGS_MAX) return;
  const k = await chaveDe(id).catch(() => null);
  if (!k) return; // ainda sem a chave dessa pessoa: volta no próximo anúncio
  let ok = false;
  try { ok = await crypto.subtle.verify(ASSIN, k, deb64(sig), new TextEncoder().encode(textoTag(id, t, ts))); } catch {}
  if (!ok) return;
  // a conferência esperou: pode ter chegado outro pedido para a mesma tag (ou você escolhido uma) nesse meio tempo
  const ja2 = eu.tags[t];
  if (ja2 && ja2.id !== id && ganhaDe(ja2, id, ts)) return;
  const outra2 = tagPorId.get(id);
  if (outra2 && outra2 !== t && eu.tags[outra2].ts <= ts) return;
  const perdi = ja2?.id === eu.id;
  if (outra2 && outra2 !== t) delete eu.tags[outra2];
  eu.tags[t] = { id, ts, sig };
  indexarTags();
  salvarEmBreve();
  if (perdi) { registrar('aviso', 'nome de usuário: outra pessoa pegou antes'); eu.tagAdiada = false; if (typeof renderTagPerfil === 'function') renderTagPerfil(); setTimeout(pedirTag, 2000); }
  render();
}

// ------------------------------------------------------------ teste rápido (só nas cópias de teste, no console)
function testarTags() {
  const ok = (c, m) => { if (!c) throw new Error('tag: ' + m); };
  ok(normalizarTag('Ana Souza') === 'ana_souza', 'normalizar');
  ok(normalizarTag('João.') === 'joao.', 'acentos');
  ok(!tagValida('ab') && !tagValida('.ab') && !tagValida('a..b') && tagValida('a.b_c'), 'formato');
  return 'ok';
}

/** Quem já usava o app (ou perdeu a tag) escolhe o nome de usuário numa janelinha. Obrigatório desde a 1.3 (sem "Depois"). */
function pedirTag() {
  if (minhaTag() || !eu.nome) return;
  // espera só o primeiro uso (que já pede o nome de usuário); por cima de qualquer outra janela, abre na hora
  if (!$('boas-vindas').classList.contains('oculto')) { setTimeout(pedirTag, 3000); return; }
  const d = $('dlg-tag');
  if (d.open) return;
  const inp = $('dlg-tag-inp'), erro = $('dlg-tag-erro');
  inp.value = tagPerdida() ? '' : normalizarTag(eu.nome);
  erro.textContent = tagPerdida() ? `@${eu.tag.t} já pertence a outro usuário` : inp.value ? problemaTag(inp.value) : '';
  d.returnValue = '';
  d.showModal();
  inp.focus();
}
function ligarPedirTag() {
  const d = $('dlg-tag'), inp = $('dlg-tag-inp'), erro = $('dlg-tag-erro');
  inp.addEventListener('input', () => { inp.value = normalizarTag(inp.value); erro.textContent = inp.value ? problemaTag(inp.value) : ''; });
  $('dlg-tag-ok').addEventListener('click', async (e) => {
    e.preventDefault();
    const r = await definirTag(inp.value);
    if (r) { erro.textContent = r; inp.focus(); return; }
    d.close('ok');
    render();
  });
  // obrigatório: Esc não fecha, e se fechar por qualquer caminho (o navegador fecha no segundo Esc), abre de novo
  d.addEventListener('cancel', (e) => e.preventDefault());
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); });
  d.addEventListener('close', () => { if (!minhaTag()) requestAnimationFrame(() => { if (!d.open) { d.showModal(); inp.focus(); } }); });
}
