'use strict';
// Mensagens assinadas: cada PC tem uma chave (ECDSA P-256, do próprio WebView2) e assina o que escreve.
// A parte pública vai no anúncio de presença; cada um guarda a de cada pessoa na primeira vez que vê (e não
// troca depois). Assim o histórico repassado por um amigo não consegue trazer mensagem inventada em nome de outro:
// - assinatura que não confere: descartada;
// - sem assinatura, de quem já assina: só passa se for de antes de a gente conhecer a chave dela (versão antiga).
// A chave privada fica só no perfil deste PC (nunca vai para a rede).

let minhaChave = null;
const chavesPub = new Map(); // id -> { pk, k }
const pksVistos = new Map(); // id -> { pk, desde } (também de quem não fica guardado, como as cópias de teste)
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, ASSIN = { name: 'ECDSA', hash: 'SHA-256' };
// em pedaços: de uma vez só, acima de ~120 KB o String.fromCharCode estoura e a mensagem grande ia sem cifrar
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const deb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function prepararAssinatura() {
  if (!crypto.subtle) return;
  if (eu.assin?.priv && eu.assin?.pub) {
    try { minhaChave = await crypto.subtle.importKey('jwk', eu.assin.priv, ALG, false, ['sign']); return; } catch (e) { registrar('aviso', 'chave: ' + e); }
  }
  const par = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
  const priv = await crypto.subtle.exportKey('jwk', par.privateKey);
  const pub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)));
  eu.assin = { priv, pub };
  minhaChave = par.privateKey;
  salvarEmBreve();
}

/** O que a assinatura cobre: tudo o que aparece da mensagem (inclusive a edição e o "apagada"). */
const textoAssinado = (m) => JSON.stringify([m.id, m.de, m.ts, m.txt || '', m.anexo?.nome || '', m.anexo?.tam || 0, m.enq || null, m.ev || null, m.ed || 0, m.apagada ? 1 : 0]);

async function assinarMsg(m) {
  if (!minhaChave || m.de !== eu.id) return;
  try { m.sig = b64(new Uint8Array(await crypto.subtle.sign(ASSIN, minhaChave, new TextEncoder().encode(textoAssinado(m))))); } catch (e) { registrar('aviso', 'assinar: ' + e); }
}

/** Chave pública anunciada por alguém: guarda na primeira vez; outra depois disso é ignorada (e registrada). */
function lembrarChave(id, pk, guardado) {
  if (typeof pk !== 'string' || pk.length < 80 || pk.length > 120) return;
  const conhecida = guardado?.pk || pksVistos.get(id)?.pk;
  if (!conhecida) {
    const desde = Date.now();
    pksVistos.set(id, { pk, desde });
    if (guardado) { guardado.pk = pk; guardado.pkDesde = desde; salvarEmBreve(); }
  } else if (conhecida !== pk) {
    // chave nova para alguém conhecido: fica ignorada até você confiar nela (no cartão da pessoa)
    const v = pksVistos.get(id) || { pk: conhecida, desde: guardado?.pkDesde || 0 };
    if (v.nova === pk) return;
    pksVistos.set(id, { ...v, nova: pk });
    registrar('aviso', `chave diferente para ${id.slice(0, 8)}: ignorada`);
    const nome = st.presenca.get(id)?.nome || guardado?.nome;
    if (nome) aviso(`A chave de ${nome} mudou. Confira no cartão.`, true);
    if (typeof render === 'function') render();
  } else if (guardado && !guardado.pk) { guardado.pk = conhecida; guardado.pkDesde = pksVistos.get(id).desde; }
}
const pkDe = (id) => (id === eu.id ? eu.assin?.pub : eu.conhecidos[id]?.pk || pksVistos.get(id)?.pk) || null;
/** Chave nova (ainda não aceita) de alguém conhecido, ou null. */
const chaveMudou = (id) => { const v = pksVistos.get(id); return v?.nova && v.nova !== pkDe(id) ? v.nova : null; };
/** Aceita a chave nova (a pessoa reinstalou o Windows, trocou de PC...). */
function confiarNovaChave(id) {
  const nova = chaveMudou(id);
  if (!nova) return;
  const desde = Date.now(), g = eu.conhecidos[id];
  if (g) { g.pk = nova; g.pkDesde = desde; salvarEmBreve(); }
  pksVistos.set(id, { pk: nova, desde });
  chavesPub.delete(id); segredos.delete(id);
  registrar('info', `chave nova aceita para ${id.slice(0, 8)}`);
}
const pkDesde = (id) => eu.conhecidos[id]?.pkDesde || pksVistos.get(id)?.desde || 0;

async function chaveDe(id) {
  const pk = pkDe(id);
  if (!pk) return null;
  const c = chavesPub.get(id);
  if (c?.pk === pk) return c.k;
  const k = await crypto.subtle.importKey('raw', deb64(pk), ALG, false, ['verify']);
  chavesPub.set(id, { pk, k });
  return k;
}
async function conferirMsg(m) {
  if (m.de === eu.id) return true; // as minhas o juntar já confere (só existe a que eu tenho)
  const pk = pkDe(m.de);
  // sem assinatura, de quem já assina: só mensagem de antes das assinaturas (1.2.6, dez/2026); depois disso era forja com data antiga
  if (!m.sig) return !pk || (m.ts < pkDesde(m.de) && m.ts < Date.UTC(2026, 11, 1));
  if (!pk) return true; // ainda não vimos a chave dessa pessoa: não dá para conferir
  try { return await crypto.subtle.verify(ASSIN, await chaveDe(m.de), deb64(m.sig), new TextEncoder().encode(textoAssinado(m))); } catch { return false; }
}
// Mensagens diretas cifradas (chat, chamadas, combinação da voz): ECDH com a mesma chave das assinaturas.
// A pública do outro é a guardada na primeira vez (a mesma que confere as assinaturas), então ninguém no meio lê
// nem se passa pela pessoa. Cada par tem um segredo só dele (AES-GCM).
// Contra reenvio: cada envelope leva a hora (dentro da parte cifrada); velho (> 10 min) ou repetido é recusado.
const ivsVistos = new Map(); // iv -> quando
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
let minhaEcdh = null;
const segredos = new Map(); // id -> { pk, k }
async function segredoCom(id) {
  // a chave fixada (a da primeira vez, ou a nova depois de Confiar no cartão): outro PC anunciando o id da pessoa não lê nada
  const pk = pkDe(id);
  if (!pk || !eu.assin?.priv || !crypto.subtle) return null;
  const s = segredos.get(id);
  if (s?.pk === pk) return s.k;
  minhaEcdh ||= await crypto.subtle.importKey('jwk', { ...eu.assin.priv, key_ops: undefined }, ECDH, false, ['deriveBits']);
  const pub = await crypto.subtle.importKey('raw', deb64(pk), ECDH, false, []);
  const base = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, minhaEcdh, 256), 'HKDF', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode('rvc-direto-v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  segredos.set(id, { pk, k });
  return k;
}
/** Texto JSON da mensagem -> envelope cifrado para `id` (ou o próprio texto, se o outro ainda não cifra). */
async function cifrarPara(id, msg) {
  const k = id && st.presenca.get(id)?.cf ? await segredoCom(id).catch(() => null) : null;
  if (!k) return msg;
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const comHora = msg.replace(/}$/, `,"tc":${Date.now()}}`);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(eu.id) }, k, await comprimir(new TextEncoder().encode(comHora), true)));
    const u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12);
    return JSON.stringify({ de: eu.id, x: b64(u) });
  } catch (e) { registrar('aviso', 'cifrar: ' + e); return msg; }
}
/** Envelope recebido -> texto JSON (null se não abrir: chave errada ou mexido no caminho). */
async function decifrarDe(de, x) {
  const k = typeof x === 'string' && x.length < 800000 ? await segredoCom(de).catch(() => null) : null;
  if (!k) return null;
  try {
    const u = deb64(x), iv = b64(u.subarray(0, 12)), agora = Date.now();
    if (ivsVistos.has(iv)) return null;
    const claro = await comprimir(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: new TextEncoder().encode(de) }, k, u.subarray(12))), false);
    if (claro.length > 2 * 1024 * 1024) return null;
    const txt = new TextDecoder().decode(claro);
    const tc = Number(/"tc":(\d+)}$/.exec(txt)?.[1]);
    if (!(Math.abs(agora - tc) < 600000)) return null; // velho demais (ou relógio muito errado)
    for (const [k2, t] of ivsVistos) if (agora - t > 600000) ivsVistos.delete(k2); else break;
    ivsVistos.set(iv, agora);
    return txt;
  } catch { registrar('aviso', `mensagem cifrada de ${de.slice(0, 8)} não abriu`); return null; }
}

/** Histórico que veio de um terceiro: só fica o que confere. */
async function filtrarAssinadas(lista) {
  const ok = await Promise.all(lista.map(conferirMsg));
  const fora = lista.length - ok.filter(Boolean).length;
  if (fora) registrar('aviso', `histórico: ${fora} mensagem(ns) com assinatura que não confere, descartada(s)`);
  return lista.filter((_, i) => ok[i]);
}
