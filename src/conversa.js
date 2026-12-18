'use strict';
// Conversa: texto na sala e privada, com entregue/visto, anexos, áudio e emojis.
// Sem servidor: cada PC guarda o histórico; as mensagens vão direto pela porta TCP de cada um.
// Privada para quem está offline fica esperando no seu PC e vai quando a pessoa aparecer.

Object.assign(ICONES, {
  naoEnviada: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
  figurinha: '<path class="d" d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9.5L21 14.5V5a2 2 0 0 0-2-2"/><path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9.5L21 14.5V5a2 2 0 0 0-2-2"/><path class="d" d="M15 21v-4a2 2 0 0 1 2-2h4Z"/><path d="M15 21v-4a2 2 0 0 1 2-2h4"/><path d="M8.5 13.5s1.3 1.5 3.5 1.5M9 9h.01M15 9h.01"/>',
  enquete: '<path d="M3 3v18h18"/><rect class="d" x="7" y="12" width="3" height="5" rx="1"/><rect x="7" y="12" width="3" height="5" rx="1"/><rect class="d" x="12" y="8" width="3" height="9" rx="1"/><rect x="12" y="8" width="3" height="9" rx="1"/><rect class="d" x="17" y="5" width="3" height="12" rx="1"/><rect x="17" y="5" width="3" height="12" rx="1"/>',
  calendario: '<rect class="d" x="3" y="4.5" width="18" height="16.5" rx="2.5"/><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path class="d" d="M3 10h18V7a2.5 2.5 0 0 0-2.5-2.5h-13A2.5 2.5 0 0 0 3 7Z"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
  telefoneX: '<path class="d" d="M6.3 3.6c.9-.6 2.1-.3 2.6.6l1.5 2.6c.4.7.3 1.6-.3 2.2l-1.1 1c.9 1.9 2.5 3.5 4.4 4.4l1-1.1c.6-.6 1.5-.7 2.2-.3l2.6 1.5c.9.5 1.2 1.7.6 2.6l-.8 1.2c-.8 1.2-2.2 1.8-3.6 1.4C10.2 18.3 5.7 13.8 4.3 8.6 3.9 7.2 4.5 5.8 5.7 5Z"/><path d="M6.3 3.6c.9-.6 2.1-.3 2.6.6l1.5 2.6c.4.7.3 1.6-.3 2.2l-1.1 1c.9 1.9 2.5 3.5 4.4 4.4l1-1.1c.6-.6 1.5-.7 2.2-.3l2.6 1.5c.9.5 1.2 1.7.6 2.6l-.8 1.2c-.8 1.2-2.2 1.8-3.6 1.4C10.2 18.3 5.7 13.8 4.3 8.6 3.9 7.2 4.5 5.8 5.7 5Z"/><path d="M16 3l5 5M21 3l-5 5"/>',
  tocar: '<path class="d" d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2Z"/><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2Z"/>',
  pausar: '<rect class="d" x="6" y="4.5" width="4" height="15" rx="1.4"/><rect x="6" y="4.5" width="4" height="15" rx="1.4"/><rect class="d" x="14" y="4.5" width="4" height="15" rx="1.4"/><rect x="14" y="4.5" width="4" height="15" rx="1.4"/>',
  balao: '<path class="d" d="M12 3.5c4.7 0 8.5 3.2 8.5 7.3s-3.8 7.2-8.5 7.2c-.9 0-1.8-.1-2.6-.3L5 20l.9-3.6C4.4 15 3.5 13 3.5 10.8 3.5 6.7 7.3 3.5 12 3.5Z"/><path d="M12 3.5c4.7 0 8.5 3.2 8.5 7.3s-3.8 7.2-8.5 7.2c-.9 0-1.8-.1-2.6-.3L5 20l.9-3.6C4.4 15 3.5 13 3.5 10.8 3.5 6.7 7.3 3.5 12 3.5Z"/><path d="M8.6 10.9h.01M12 10.9h.01M15.4 10.9h.01" stroke-width="2.4"/>',
  contaGotas: '<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path class="d" d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>',
  envelope: '<rect class="d" x="3" y="5.5" width="18" height="13.5" rx="2.5"/><rect x="3" y="5.5" width="18" height="13.5" rx="2.5"/><path d="m3.5 7 8.5 6.5L20.5 7"/>',
  envelopeAberto: '<path class="d" d="M3 10.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8.5L12 4Z"/><path d="M3 10.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8.5L12 4Z"/><path d="m3.5 11 8.5 6 8.5-6"/>',
  enviar: '<path class="d" d="M14.5 21.7a.5.5 0 0 0 .9 0L22 2.6a.5.5 0 0 0-.6-.6L2.3 8.6a.5.5 0 0 0 0 .9l7.9 3.2a2 2 0 0 1 1.1 1.1Z"/><path d="M14.5 21.7a.5.5 0 0 0 .9 0L22 2.6a.5.5 0 0 0-.6-.6L2.3 8.6a.5.5 0 0 0 0 .9l7.9 3.2a2 2 0 0 1 1.1 1.1Z"/><path d="m21.9 2.1-10.9 10.9"/>',
  relogio: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M12 6.5V12l3.5 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checks: '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  clipe: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  emoji: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
  arquivo: '<path class="d" d="M14.5 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-12Z"/><path d="M14.5 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-12Z"/><path d="M14 2.5v4a1.5 1.5 0 0 0 1.5 1.5h4"/>',
  baixar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
  quadrado: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  lixo: '<path class="d" d="M5 6.5h14l-1 13.5a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8Z"/><path d="M5 6.5h14l-1 13.5a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8Z"/><path d="M3 6.5h18M9 6.5V4.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 4.5v2M10 11v6M14 11v6"/>',
  responder: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  encaminhar: '<path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
  fixar: '<path d="M12 17v5"/><path class="d" d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z"/>',
  copiar: '<rect class="d" x="8" y="8" width="13.5" height="13.5" rx="2.5"/><rect x="8" y="8" width="13.5" height="13.5" rx="2.5"/><path d="M4 16c-1.1 0-2-.9-2-2V4.5C2 3.1 3.1 2 4.5 2H14c1.1 0 2 .9 2 2"/>',
  cutucar: '<path d="M18 11V6a2 2 0 0 0-4 0v1M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  videoArq: '<rect class="d" x="2.5" y="6" width="13" height="12" rx="2.5"/><rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path class="d" d="m15.5 10.5 5.2-3.2a.6.6 0 0 1 .9.5v8.4a.6.6 0 0 1-.9.5l-5.2-3.2Z"/><path d="m15.5 10.5 5.2-3.2a.6.6 0 0 1 .9.5v8.4a.6.6 0 0 1-.9.5l-5.2-3.2Z"/>',
  imagem: '<rect class="d" x="3" y="3" width="18" height="18" rx="2.5"/><rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="9" cy="9" r="2" fill="currentColor" stroke="none"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  fotoCam: '<path class="d" d="M14.5 4h-5L7 7H4.5A2.5 2.5 0 0 0 2 9.5v8A2.5 2.5 0 0 0 4.5 20h15a2.5 2.5 0 0 0 2.5-2.5v-8A2.5 2.5 0 0 0 19.5 7H17Z"/><path d="M14.5 4h-5L7 7H4.5A2.5 2.5 0 0 0 2 9.5v8A2.5 2.5 0 0 0 4.5 20h15a2.5 2.5 0 0 0 2.5-2.5v-8A2.5 2.5 0 0 0 19.5 7H17Z"/><circle cx="12" cy="13" r="3.2"/>',
  musica: '<path d="M9 18V5l12-2v13"/><circle class="d" cx="6" cy="18" r="3"/><circle cx="6" cy="18" r="3"/><circle class="d" cx="18" cy="16" r="3"/><circle cx="18" cy="16" r="3"/>',
  // rostinhos que o botão de emoji sorteia ao passar o mouse
  rostoRiso: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path class="d" d="M7.5 13h9a4.5 4.5 0 0 1-9 0Z"/><path d="M7.5 13h9a4.5 4.5 0 0 1-9 0Z"/><path d="M8.5 9.5 10 8.5M15.5 9.5 14 8.5"/>',
  rostoPisca: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M14 9.5h2.5"/>',
  rostoLingua: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M8 14h8"/><path class="d" d="M11 14v2.2a1.5 1.5 0 0 0 3 0V14"/><path d="M11 14v2.2a1.5 1.5 0 0 0 3 0V14"/><path d="M9 9h.01M15 9h.01"/>',
  rostoUau: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="15.5" r="2"/><path d="M9 9h.01M15 9h.01"/>',
  rostoLegal: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M5.5 9.5h13"/><path d="M7 9.5a2.5 2 0 0 0 4 0M13 9.5a2.5 2 0 0 0 4 0" fill="currentColor"/><path d="M9 15.5s1.2 1 3 1 3-1 3-1"/>',
  rostoAmor: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 10.5 7.6 9.2a.9.9 0 1 1 1.4-1.1.9.9 0 1 1 1.4 1.1zM15 10.5l-1.4-1.3a.9.9 0 1 1 1.4-1.1.9.9 0 1 1 1.4 1.1z" fill="currentColor"/>',
  mais3: '<circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
});

const MAX_MSGS = 3000;           // no arquivo da conversa; as mais antigas vão para os arquivos de histórico (nada é apagado)
const POR_ARQUIVO = 3000;         // mensagens por arquivo de histórico
const MAX_TEXTO = 4000;
const AUTO_BAIXAR = 10 * 1024 * 1024; // abaixo disso, imagens, vídeos e áudios chegam sozinhos; acima, baixa ao clicar
const MAX_ARQUIVO = 200 * 1024 * 1024;

const convs = new Map(); // id -> { id, msgs, carregada, carregando, versao }
// programas e scripts recebidos não abrem direto (a mesma lista do arquivos.rs)
const EXECUTAVEIS = new Set('exe com scr bat cmd pif msi msix msp appx ps1 psm1 vbs vbe js jse wsf wsh hta lnk url reg cpl jar dll sys inf scf chm iso img vhd vhdx appref application gadget msc settingcontent'.split(' '));
const ehExecutavel = (n) => EXECUTAVEIS.has(String(n).split('.').pop().toLowerCase());
const nomeAnexoValido = (n) => typeof n === 'string' && /^[0-9a-f]{32}(\.[a-z0-9]{1,8})?$/.test(n);

// ------------------------------------------------------------ armazenamento
function conv(id) {
  let c = convs.get(id);
  if (!c) { c = { id, msgs: [], carregada: false, carregando: null, versao: 0, ocultas: new Set(), limpoAte: 0 }; convs.set(id, c); }
  return c;
}
async function carregarConv(id) {
  const c = conv(id);
  if (c.carregada) return c;
  c.carregando ||= (async () => {
    let t;
    // o arquivo pode estar preso um instante (antivírus, OneDrive): tenta de novo; sem conseguir ler, não grava por cima
    for (let i = 0; ; i++) {
      try { t = await invoke('conversa_ler', { conv: id }); break; }
      catch (e) {
        if (i < 2) { await new Promise((r) => setTimeout(r, 700)); continue; }
        registrar('aviso', 'ler conversa (fica sem gravar até abrir de novo): ' + e); c.carregando = null; c.falhouEm = Date.now(); return;
      }
    }
    try {
      const d = t ? JSON.parse(t) : null;
      const antigas = Array.isArray(d?.msgs) ? d.msgs.map(msgValida).filter(Boolean) : [];
      // apagadas só para mim e "limpar conversa": não voltam com o histórico de outro PC
      if (Array.isArray(d?.ocultas)) for (const x of d.ocultas.slice(-2000)) if (typeof x === 'string') c.ocultas.add(x);
      if (Number.isFinite(Number(d?.limpoAte))) c.limpoAte = Math.max(c.limpoAte, Number(d.limpoAte));
      c.arq = Math.max(0, Math.min(999, Number(d?.arq) | 0)); c.arqLidos = 0; c.velhas = 0;
      juntar(c, antigas);
      if (typeof provasDoHistorico === 'function') provasDoHistorico(antigas);
    } catch (e) { registrar('aviso', 'ler conversa: ' + e); }
    c.carregada = true;
  })();
  await c.carregando;
  return c;
}
/** Não conseguiu ler o arquivo agora há pouco: espera antes de tentar de novo (antes tentava sem parar). */
const falhouHaPouco = (c) => Date.now() - (c?.falhouEm || 0) < 30000;
let gravarT = new Map();
function gravarConv(c) {
  c.versao++;
  clearTimeout(gravarT.get(c.id));
  gravarT.set(c.id, setTimeout(() => {
    if (!c.carregada) return;
    // só grava depois que o histórico guardou as que saíram (senão elas sumiriam se o app fechasse no meio)
    Promise.resolve(c.arquivando).then(() => invoke('conversa_gravar', { conv: c.id, conteudo: JSON.stringify({ msgs: c.msgs.slice(c.velhas || 0).slice(-(MAX_MSGS + (c.presas || 0))), ocultas: [...c.ocultas].slice(-2000), limpoAte: c.limpoAte || undefined, arq: c.arq || undefined }) }))
      .catch((e) => registrar('aviso', 'gravar conversa: ' + e));
  }, 800));
}
/** Uma linha que descreve a mensagem (lista de conversas, aviso no canto). */
function resumoMsg(m) {
  if (m.enq) return 'Enquete: ' + m.enq.perg;
  if (m.ev) return 'Evento: ' + m.ev.titulo;
  if (m.gk) return 'Chave do GIF';
  if (m.txt) return semFormatacao(semTokensEmoji(m.txt));
  const a = m.anexo;
  if (!a) return '';
  if (a.fig) return 'Figurinha';
  if (a.gif) return 'GIF';
  if (a.mime.startsWith('audio/')) return 'Áudio';
  if (a.mime.startsWith('image/')) return 'Imagem';
  return a.original;
}
/** Junta mensagens novas (sem repetir) e mantém em ordem de horário. Devolve as que eram novas. */
/** Junta mensagens recebidas. `fonte`: quem mandou (no histórico vindo de outro PC). Edição e apagar só valem se vierem
 *  do próprio autor; uma mensagem com o seu id só existe se foi você que escreveu. */
const DO_HISTORICO = new WeakSet(); // mensagens que vieram dos arquivos de histórico (as "velhas" de cada conversa)
function juntar(c, lista, fonte = null) {
  const ids = new Map(c.msgs.map((m) => [m.id, m]));
  const novas = [];
  let mudou = false;
  for (const m of lista) {
    if (c.ocultas.has(m.id) || m.ts <= c.limpoAte) continue;
    const ja = ids.get(m.id);
    if (fonte && ja && ja.de !== m.de) continue; // id repetido com outro autor: forjado
    if (fonte && !ja && m.de === eu.id) continue; // "mensagem sua" que você não tem: forjada
    if (ja) {
      if (fonte && fonte !== ja.de) {
        // terceiro passando adiante: só recibos, reações e fixar (a edição de texto tem que vir do autor)
        for (const k of ['entr', 'vist']) if (m[k]?.length) ja[k] = [...new Set([...(ja[k] || []), ...m[k]])];
        juntarHorasRecibo(ja, m);
        if (m.reac && (m.rts || 0) > (ja.rts || 0)) { ja.reac = m.reac; ja.rts = m.rts; mudou = true; }
        if ((m.fts || 0) > (ja.fts || 0)) { ja.fts = m.fts; ja.fix = m.fix || 0; mudou = true; }
        // edição/apagar repassados: só com a assinatura do autor (já conferida), que cobre texto, edição e apagada
        if (m.sig && pkDe(m.de) && (m.ed || 0) > (ja.ed || 0)) { ja.ed = m.ed; ja.txt = m.txt; ja.apagada = !!m.apagada; ja.sig = m.sig; if (m.apagada) delete ja.anexo; mudou = true; }
        continue;
      }
      // recibos: só somam
      for (const k of ['entr', 'vist']) if (m[k]?.length) ja[k] = [...new Set([...(ja[k] || []), ...m[k]])];
      juntarHorasRecibo(ja, m);
      // edição/apagada e reações: vale a mais recente
      if ((m.ed || 0) > (ja.ed || 0)) { ja.ed = m.ed; ja.txt = m.txt; ja.apagada = !!m.apagada; if (m.sig) ja.sig = m.sig; if (m.apagada) delete ja.anexo; mudou = true; }
      if (m.reac && (m.rts || 0) > (ja.rts || 0)) { ja.reac = m.reac; ja.rts = m.rts; mudou = true; }
      if ((m.fts || 0) > (ja.fts || 0)) { ja.fts = m.fts; ja.fix = m.fix || 0; mudou = true; }
      continue;
    }
    ids.set(m.id, m); c.msgs.push(m); novas.push(m);
  }
  novas.mudou = mudou;
  if (novas.length) {
    c.msgs.sort((a, b) => a.ts - b.ts);
    // as que vieram do histórico ficam sempre no começo (uma mensagem com hora antiga caía no meio delas e não era gravada)
    if (c.velhas) c.msgs = [...c.msgs.filter((m) => DO_HISTORICO.has(m)), ...c.msgs.filter((m) => !DO_HISTORICO.has(m))];
    // passou do limite: as mais antigas vão para o histórico (as que vieram do histórico ao rolar não contam)
    const sobra = c.msgs.length - (c.velhas || 0) - MAX_MSGS;
    if (sobra > 0) arquivar(c, c.msgs.slice(c.velhas || 0, (c.velhas || 0) + sobra));
  }
  return novas;
}

function reacoesValidas(r) {
  if (!r || typeof r !== 'object') return null;
  const o = {};
  for (const [e, ids] of Object.entries(r).slice(0, 20)) {
    if (typeof e !== 'string' || !e || e.length > 16 || !Array.isArray(ids)) continue;
    const l = ids.filter((x) => typeof x === 'string' && x.length <= 64).slice(0, 32);
    if (l.length) o[e] = [...new Set(l)];
  }
  return Object.keys(o).length ? o : null;
}
/** O que vai pela rede de cada mensagem (sem os recibos, que são de cada PC). */
const campos = ({ id, de, nome, cor, ts, txt, anexo, ed, apagada, reac, rts, resp, enc, fix, fts, enq, ev, sig, gal, gk }) => ({ id, de, nome, cor, ts, txt, anexo, ed, apagada, reac, rts, resp, enc, fix, fts, enq, ev, sig, gal, gk });

const CHAVE_PROIBIDA = new Set(['__proto__', 'constructor', 'prototype']);

/** Rascunhos: o que ficou escrito em cada conversa. Ficam no perfil (voltam depois de fechar o app)
 *  e aparecem na lista de conversas como "Rascunho:". */
const rascTimers = new Map(); // um por conversa: escrever em duas seguidas não perde o rascunho da primeira
function rascunho(conv) { const t = eu.rascunhos?.[conv]; return typeof t === 'string' ? t : ''; }
function guardarRascunho(conv, t) {
  clearTimeout(rascTimers.get(conv)); rascTimers.delete(conv);
  if (typeof conv !== 'string' || !conv || CHAVE_PROIBIDA.has(conv)) return;
  t = String(t || '').slice(0, 4000);
  if (!t.trim()) t = '';
  if (rascunho(conv) === t) return;
  if (!eu.rascunhos || typeof eu.rascunhos !== 'object' || Array.isArray(eu.rascunhos)) eu.rascunhos = {};
  if (t) eu.rascunhos[conv] = t; else delete eu.rascunhos[conv];
  const ks = Object.keys(eu.rascunhos);
  if (ks.length > 60) delete eu.rascunhos[ks[0]];
  salvarEmBreve();
}
function guardarRascunhoEmBreve(conv, t) { clearTimeout(rascTimers.get(conv)); rascTimers.set(conv, setTimeout(() => guardarRascunho(conv, t), 800)); }
/** Hora de um recibo (ms): número válido, nunca muito no futuro. 0 = sem hora. */
const tsRecibo = (t) => { const n = Number(t); return Number.isFinite(n) && n > 1.5e12 ? Math.min(n, Date.now() + 60000) : 0; };
function juntarHorasRecibo(ja, m) {
  for (const k of ['entrTs', 'vistTs']) for (const [x, t] of Object.entries(m[k] || {})) if (!ja[k]?.[x] || t < ja[k][x]) (ja[k] ||= {})[x] = t;
}
/** Leitura em grupos e servidores fica sempre ligada; a opção vale só para as privadas. */
const leituraLigada = (conv) => eu.confirmaLeitura !== false || !conv.startsWith('p:');
/** Vistos guardados para quem estava offline: [id, hora] (os antigos eram só o id). */
function juntarVistosPend(de, conv, ids) {
  const pend = ((eu.vistosPend ||= {})[de] ||= {}), agora = Date.now();
  pend[conv] = [...(pend[conv] || []), ...ids.map((x) => [x, agora])].slice(-200); salvarEmBreve();
}

/** Horário de reação/fixar: nunca no futuro (um valor enorme travava o fixar e voltava votos de enquete). */
const ateAgora = (t) => Math.max(0, Math.min(Number(t) || 0, Date.now() + 60000));
function msgValida(m) {
  if (!m || typeof m !== 'object' || typeof m.id !== 'string' || m.id.length > 40 || typeof m.de !== 'string' || m.de.length > 64) return null;
  const ts = Number(m.ts);
  if (!(ts > 1e12 && ts < 1e14)) return null; // fora disso a data nem formata (e quebrava o painel da sala)
  const v = { id: m.id, de: m.de, nome: texto(m.nome, 32) || 'Sem nome', cor: corValida(m.cor), ts: Math.min(ts, Date.now() + 60000), txt: texto(m.txt, MAX_TEXTO) };
  if (m.de === '' && m.cham && Number(m.cham.ini) > 1e12 && Number(m.cham.ini) < 1e14) {
    v.cham = { ini: Number(m.cham.ini) };
    if (Number.isFinite(Number(m.cham.fim))) v.cham.fim = Number(m.cham.fim);
    if (Number.isFinite(Number(m.cham.ate))) v.cham.ate = Number(m.cham.ate);
    if (['perdida', 'nao-atendida', 'recusada'].includes(m.cham.tipo)) v.cham.tipo = m.cham.tipo;
    return v;
  }
  if (m.de === '' && (m.cut === 'env' || m.cut === 'rec')) return { ...v, txt: '', cut: m.cut }; // cutucada (só deste PC)
  const a = m.anexo;
  if (a && nomeAnexoValido(a.nome)) v.anexo = { nome: a.nome, original: texto(a.original, 120) || 'arquivo', tam: Math.max(0, Number(a.tam) || 0), mime: texto(a.mime, 60) };
  if (v.anexo && a.doc === true) v.anexo.doc = true; // mandado como documento: sem prévia, baixa só quem quiser
  if (v.anexo && a.fig === true) v.anexo.fig = true; // figurinha
  if (v.anexo && a.gif === true) v.anexo.gif = true; // GIF (GIPHY)
  const q = m.enq;
  if (q && typeof q === 'object' && Array.isArray(q.ops)) {
    const ops = q.ops.map((o) => texto(o, 80).trim()).filter(Boolean).slice(0, 8);
    if (ops.length >= 2) v.enq = { perg: texto(q.perg, 200).trim() || 'Enquete', ops };
  }
  const e = m.ev;
  if (e && typeof e === 'object' && Number(e.quando) > 1e12 && Number(e.quando) < 1e14) {
    v.ev = { titulo: texto(e.titulo, 100).trim() || 'Evento', quando: Number(e.quando) };
    if (typeof e.sala === 'string' && e.sala.length <= 64) v.ev.sala = e.sala;
  }
  if (typeof m.sig === 'string' && m.sig.length <= 200) v.sig = m.sig;
  // chave do GIPHY mandada no chat: a chave vai no texto (assinado; versão antiga mostra o texto), gk só muda o desenho
  if (m.gk === true && CHAVE_GIF_MSG.test(v.txt)) v.gk = true;
  const ed = Number(m.ed);
  if (Number.isFinite(ed) && ed > 0) v.ed = ed;
  if (m.apagada) { v.apagada = true; v.txt = ''; delete v.anexo; }
  if (!v.txt && !v.anexo && !v.apagada && !v.enq && !v.ev) return null;
  const reac = reacoesValidas(m.reac);
  if (reac) { v.reac = reac; v.rts = ateAgora(m.rts); }
  const r = m.resp;
  if (r && typeof r.id === 'string' && r.id.length <= 40) v.resp = { id: r.id, nome: texto(r.nome, 32) || '?', txt: texto(r.txt, 120) };
  if (m.enc) v.enc = true;
  if (v.anexo && /^[a-z0-9]{6,16}$/.test(m.gal || '')) v.gal = m.gal; // várias fotos mandadas juntas: uma grade só
  const fts = ateAgora(m.fts);
  if (fts) { v.fts = fts; if (Number(m.fix)) v.fix = Number(m.fix); }
  for (const k of ['para', 'entr', 'vist', 'mudPend']) if (Array.isArray(m[k])) v[k] = m[k].filter((x) => typeof x === 'string' && x.length <= 64).slice(0, 32);
  // hora de entrega e de leitura de cada pessoa (só no seu PC, como os recibos)
  for (const k of ['entrTs', 'vistTs']) {
    if (!m[k] || typeof m[k] !== 'object') continue;
    const o = {};
    for (const [x, t] of Object.entries(m[k]).slice(0, 32)) { const n = tsRecibo(t); if (x.length <= 64 && n && !CHAVE_PROIBIDA.has(x)) o[x] = n; }
    if (Object.keys(o).length) v[k] = o;
  }
  if (m.lida) v.lida = true;
  return v;
}

// ------------------------------------------------------------ quem está em cada conversa
const convSala = (sala) => 's:' + sala;
const convDm = (pessoa) => (pessoa.startsWith('g:') ? pessoa : 'p:' + pessoa); // grupo: a chave já é o id da conversa
/** Conversa privada ou de grupo (as que ficam em "Conversas"). */
const ehPriv = (id) => id.startsWith('p:') || id.startsWith('g:');
/** A chave em eu.dms: a pessoa, ou o próprio id do grupo. */
const chavePriv = (id) => (id.startsWith('g:') ? id : id.slice(2));
/** Quem é do grupo, menos eu. */
const outrosDoGrupo = (id) => (eu.dms[id]?.membros || []).filter((x) => x !== eu.id);
/** Os campos do pacote que dizem de que conversa é. */
const marcaConv = (id) => (id.startsWith('s:') ? { salaId: id.slice(2) } : id.startsWith('g:') ? { grupoId: id.slice(2) } : {});
/** De que conversa é um pacote que chegou (null: grupo que não conheço ou de que a pessoa não é). */
function convDoPacote(m) {
  if (m.grupoId !== undefined) {
    const g = 'g:' + m.grupoId;
    return typeof m.grupoId === 'string' && eu.dms[g]?.membros?.includes(m.de) ? g : null;
  }
  if (typeof m.salaId !== 'string' || m.salaId.length > 64) return convDm(m.de);
  // canal de servidor: banido ou expulso não escreve, não reage nem fixa
  const p = st.presenca.get(m.de);
  return p && doServidor(p, servidorDoCanal(m.salaId)) ? convSala(m.salaId) : null;
}
function destinatarios(id) {
  if (id.startsWith('p:')) { const p = st.presenca.get(id.slice(2)); return p?.porta ? [p] : []; }
  if (id.startsWith('g:')) return outrosDoGrupo(id).map((x) => st.presenca.get(x)).filter((p) => p?.porta);
  // a conversa da sala é do servidor todo (como um canal de texto): vai para todo mundo online dele
  const srv = servidorDoCanal(id.slice(2));
  return [...st.presenca.values()].filter((p) => p.porta && doServidor(p, srv));
}
/** Conta para o "Visto" da sala? Cópias de teste não (a não ser entre elas); offline, só quem é do grupo. */
const contaNoVisto = (x) => { const p = st.presenca.get(x); return p ? souCopiaTeste() || !p.teste : !!eu.conhecidos[x]; };
/** Quem precisa ver uma mensagem da sala para ela ficar "Vista": o grupo todo, online ou não (quem apareceu nos últimos 30 dias). */
function grupoDoVisto() {
  const ids = new Set([...st.presenca.values()].map((p) => p.id).filter(contaNoVisto));
  for (const [x, c] of Object.entries(eu.conhecidos)) if (Date.now() - c.visto < 30 * 864e5) ids.add(x);
  ids.delete(eu.id);
  return [...ids];
}
/** Conversa aberta na tela agora (a da sala com o painel aberto, ou a privada). */
function convVisivel() {
  // atrás da tela inicial ou com o meio recolhido, nada está à vista (antes marcava como Vista o que ninguém leu)
  if ((typeof noInicio !== 'undefined' && noInicio) || meioRecolhido()) return null;
  if (st.dm) return convDm(st.dm);
  if (st.verSala) return convSala(st.verSala.id);
  if (eu.conversaAberta || (st.sala && !st.privada)) return convDaSala();
  return null;
}
/** Conversa que aparece dentro da sala: a do canal, ou na chamada privada a conversa com a pessoa. */
function convDaSala() {
  if (!st.sala) return null;
  if (!st.privada) return convSala(st.sala);
  const com = st.chamadaCom || [...st.pares.keys()][0];
  return com ? convDm(com) : null;
}
const janelaAtiva = () => document.visibilityState === 'visible' && document.hasFocus();

// ------------------------------------------------------------ enviar
/** extra: { resp } (respondendo a uma mensagem) ou { enc: true } (encaminhada). */
async function enviarMsg(id, txt, anexo, extra = {}) {
  st.novasDe?.delete(id); // respondeu: já leu
  txt = trocarEmojisSrv((txt || '').trim(), id).slice(0, MAX_TEXTO);
  if (!txt && !anexo && !extra.enq && !extra.ev) return;
  const c = await carregarConv(id);
  const para = id.startsWith('p:') ? [id.slice(2)] : id.startsWith('g:') ? outrosDoGrupo(id) : grupoDoVisto();
  const m = { id: crypto.randomUUID(), de: eu.id, nome: eu.nome, cor: eu.cor, ts: Date.now(), txt, para, entr: [], vist: [] };
  if (anexo) m.anexo = anexo;
  if (extra.resp) m.resp = extra.resp;
  if (extra.enc) m.enc = true;
  if (extra.enq) m.enq = extra.enq;
  if (extra.ev) m.ev = extra.ev;
  if (extra.gal) m.gal = extra.gal;
  if (extra.gk) m.gk = true;
  if (typeof assinarMsg === 'function') await assinarMsg(m);
  juntar(c, [m]);
  gravarConv(c);
  if (ehPriv(id)) lembrarDm(chavePriv(id), m);
  mandarParaTodos(id, [m]);
  renderConversas();
}
function pacote(id, msgs) {
  const corpo = { tipo: 'msg', msgs: msgs.map(campos) };
  Object.assign(corpo, marcaConv(id));
  if (id.startsWith('g:')) { const g = eu.dms[id]; corpo.grupo = { nome: g.nome, membros: g.membros }; } // quem ainda não conhece o grupo fica sabendo
  return corpo;
}
function mandarParaTodos(id, msgs) {
  for (const p of destinatarios(id)) enviarDireto(p.ip, p.porta, pacote(id, msgs));
}
/** Privadas que ainda não chegaram: tenta de novo quando a pessoa está online. */
function reenviarPendentes() {
  mandarAmizadesPend();
  // vistos de quem estava offline quando eu li: vão agora que a pessoa voltou
  for (const [de, porConv] of Object.entries(eu.vistosPend || {})) {
    const p = st.presenca.get(de);
    if (!p?.porta) continue;
    for (const [conv, lista] of Object.entries(porConv)) {
      const pares = (Array.isArray(lista) ? lista : []).map((x) => (Array.isArray(x) ? x : [x, 0])).slice(-200);
      enviarDireto(p.ip, p.porta, { tipo: 'msg-visto', ids: pares.map((x) => x[0]), tss: pares.map((x) => x[1] || 0), ...marcaConv(conv) });
    }
    delete eu.vistosPend[de]; salvarEmBreve();
  }
  for (const c of convs.values()) {
    if (!c.carregada) continue;
    if (ehPriv(c.id)) {
      if (c.id.startsWith('g:') && !eu.dms[c.id]) continue; // saí do grupo
      for (const alvo of c.id.startsWith('g:') ? outrosDoGrupo(c.id) : [c.id.slice(2)]) {
        const p = st.presenca.get(alvo);
        if (!p?.porta) continue;
        const pend = c.msgs.filter((m) => m.de === eu.id && (m.para || [alvo]).includes(alvo) && (!(m.entr || []).includes(alvo) || m.mudPend?.includes(alvo)));
        if (pend.length) enviarDireto(p.ip, p.porta, pacote(c.id, pend.slice(-50)));
      }
      continue;
    }
    // sala: as suas mensagens da última hora que alguém online ainda não recebeu
    const recentes = c.msgs.filter((m) => m.de === eu.id && !m.apagada && Date.now() - m.ts < 3600000);
    if (!recentes.length) continue;
    for (const p of destinatarios(c.id)) {
      if (!podeConversar(p)) continue;
      const falta = recentes.filter((m) => !(m.entr || []).includes(p.id));
      if (!falta.length) continue;
      for (const m of falta) if (contaNoVisto(p.id) && !(m.para || []).includes(p.id)) (m.para ||= []).push(p.id); // chegou depois: passa a contar
      enviarDireto(p.ip, p.porta, pacote(c.id, falta.slice(-30)));
    }
  }
}
/** Quem tem o app antigo (antes da 1.1, sem conversa) não recebe mensagens. */
const VERSAO_CONVERSA = '1.1.0';
const podeConversar = (p) => !!p?.ver && compararVersao(p.ver, VERSAO_CONVERSA) >= 0;
setInterval(reenviarPendentes, 10000);
/** Carrega as privadas com algo esperando, para poder reenviar. */
async function carregarPendentes() { for (const id of Object.keys(eu.dms)) if (eu.dms[id].pend) await carregarConv(convDm(id)); }

// ------------------------------------------------------------ receber
async function receberMsgs(m, ip) {
  const de = m.de;
  const p = st.presenca.get(de);
  if (!p) return; // só de quem está na rede agora
  // cópias de teste não escrevem no app de verdade (nem criam grupo nele)
  if (p.teste && !souCopiaTeste()) return;
  if (m.grupoId !== undefined) aceitarGrupo(m.grupoId, m.grupo, de);
  const id = convDoPacote(m);
  if (!id) return;
  // sala escondida (privada, de teste) que não é a minha: não guarda nem conta como não lida
  if (id.startsWith('s:') && m.salaId !== st.sala && !salaConhecida(m.salaId)) return;
  const lista = (Array.isArray(m.msgs) ? m.msgs : []).slice(0, 60).map(msgValida).filter(Boolean)
    .filter((x) => x.de === de); // só aceita mensagens que são dela mesma
  if (!lista.length) return;
  for (const x of lista) { x.nome = p.nome; x.cor = p.cor; x.fonte = de; }
  const c = await carregarConv(id);
  if (!c.carregada) return; // não deu para ler o arquivo: sem recibo, quem mandou tenta de novo em 10 s (senão a mensagem sumia ao reiniciar)
  const novas = juntar(c, lista, de);
  // confirma a entrega (mesmo as repetidas: o recibo anterior pode ter se perdido)
  enviarDireto(ip, p.porta, { tipo: 'msg-ok', ids: lista.map((x) => x.id), ts: Date.now(), ...marcaConv(id) });
  if (!novas.length) { if (novas.mudou) { gravarConv(c); renderConversas(); } return; }
  gravarConv(c);
  if (digitando.get(id)?.delete(de)) renderDigitando(); // a mensagem chegou: o "digitando" sai junto
  // várias de uma vez (a fila de quem estava offline chega num pacote só): o contador soma todas, não 1
  if (ehPriv(id)) lembrarDm(chavePriv(id), novas[novas.length - 1], true, novas.length);
  for (const x of novas) if (x.anexo) baixarSePequeno(x);
  const vendo = convVisivel() === id && janelaAtiva();
  if (vendo) marcarVistas(id);
  else avisarNova(id, novas[novas.length - 1], p, novas.length, novas.filter((x) => mencionaEu(x.txt)).length);
  renderConversas();
}

// ------------------------------------------------------------ editar, apagar e reagir
function acharMsg(id, msgId) { return convs.get(id)?.msgs.find((x) => x.id === msgId); }
/** A conversa de um pacote (edição, reação, fixar, recibo), lida do disco se ainda não abriu nesta sessão:
 *  antes, um "apagar para todos" ou um "visto" numa conversa não aberta era jogado fora. Só conversas que já existem aqui. */
async function convDoDisco(id) {
  const c = convs.get(id);
  if (c?.carregada) return c;
  const existe = id.startsWith('g:') || (id.startsWith('p:') && eu.dms[chavePriv(id)]) || (id.startsWith('s:') && (!!c || salaConhecida(id.slice(2))));
  return existe ? carregarConv(id) : c || null;
}

/** Edição ou apagar numa privada: quem está offline recebe a mensagem nova quando voltar (antes, continuava vendo a antiga). */
function mudancaPendente(id, m) {
  if (!ehPriv(id)) return;
  const para = m.para || (id.startsWith('p:') ? [id.slice(2)] : outrosDoGrupo(id));
  const fora = para.filter((x) => !st.presenca.get(x)?.porta);
  if (fora.length) { m.mudPend = [...new Set([...(m.mudPend || []), ...fora])].slice(0, 32); const d = eu.dms[chavePriv(id)]; if (d) { d.pend = true; salvarEmBreve(); } }
}
async function editarMsg(id, m, txt) {
  txt = trocarEmojisSrv((txt || '').trim(), id).slice(0, MAX_TEXTO);
  if (m.de !== eu.id || !txt || txt === m.txt) return;
  m.txt = txt; m.ed = Date.now();
  mudancaPendente(id, m);
  await assinarMsg(m);
  gravarConv(convs.get(id));
  for (const p of destinatarios(id)) enviarDireto(p.ip, p.porta, { tipo: 'msg-mudar', ...marcaConv(id), id: m.id, txt, ed: m.ed, sig: m.sig });
  renderConversas();
}
async function apagarMsg(id, m) {
  if (m.de !== eu.id) return;
  if (!(await confirmar('Apagar a mensagem?', 'Ela será apagada para todos.', 'Apagar'))) return;
  m.apagada = true; m.txt = ''; delete m.anexo; m.ed = Date.now();
  mudancaPendente(id, m);
  // era a última: a lista de conversas mostra 'Mensagem apagada', não o texto
  const d = ehPriv(id) && eu.dms[chavePriv(id)];
  if (d && convs.get(id)?.msgs.findLast((x) => !x.cham && !x.cut) === m) { d.previa = 'Você: Mensagem apagada'; salvarEmBreve(); }
  await assinarMsg(m);
  gravarConv(convs.get(id));
  for (const p of destinatarios(id)) enviarDireto(p.ip, p.porta, { tipo: 'msg-mudar', ...marcaConv(id), id: m.id, apagar: true, ed: m.ed, sig: m.sig });
  renderConversas();
}
/** Some só deste PC (a mensagem de outra pessoa continua com ela). */
function apagarParaMim(id, m) {
  const c = convs.get(id);
  c.ocultas.add(m.id);
  // uma do arquivo (lá de cima): a marca do que é "velho" anda junto, senão a gravação cortava uma mensagem a mais do disco
  const i = c.msgs.findIndex((x) => x.id === m.id);
  if (i >= 0 && i < (c.velhas || 0)) c.velhas--;
  c.msgs = c.msgs.filter((x) => x.id !== m.id);
  gravarConv(c);
  renderConversas();
}
async function limparConversa(id) {
  const c = await carregarConv(id);
  if (!(await confirmar('Limpar a conversa?', 'Apaga só neste PC.', 'Limpar'))) return;
  // pela hora das próprias mensagens, não pelo relógio deste PC: com o relógio do amigo atrasado, a resposta dele
  // logo depois de limpar parecia "antes" e sumia (e ele via como entregue)
  c.limpoAte = Math.max(c.limpoAte || 0, ...(c.msgs.length ? c.msgs.map((m) => m.ts) : [Date.now()]));
  c.ocultas = new Set(c.msgs.map((m) => m.id).slice(-2000));
  c.msgs = []; c.velhas = 0; // sem zerar, nada novo era gravado até fechar o app
  const d = ehPriv(id) && eu.dms[chavePriv(id)];
  if (d) { d.previa = ''; d.nl = 0; d.pend = false; salvarEmBreve(); }
  gravarConv(c);
  renderConversas();
}
function reagir(id, m, emoji) {
  m.reac ||= {};
  const l = m.reac[emoji] || [];
  const on = !l.includes(eu.id);
  m.reac[emoji] = on ? [...l, eu.id] : l.filter((x) => x !== eu.id);
  if (!m.reac[emoji].length) delete m.reac[emoji];
  m.rts = Date.now();
  gravarConv(convs.get(id));
  for (const p of destinatarios(id)) enviarDireto(p.ip, p.porta, { tipo: 'msg-reagir', ...marcaConv(id), id: m.id, emoji, on, rts: m.rts });
  if (on) reacaoNova = { msg: m.id, emoji, t: performance.now(), minha: true };
  renderConversas();
}
/** A reação que acabou de entrar pula e solta umas faíscas (só ela, uma vez). */
let reacaoNova = null;
function festejarReacao(b, minha) {
  if (UI.semMovimento()) return;
  UI.animar(b, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: .45 }, { transform: 'scale(.92)', offset: .72 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3,.7,.4,1)' });
  if (!minha) return;
  requestAnimationFrame(() => {
    const r = b.getBoundingClientRect();
    if (!r.width) return;
    const cores = ['var(--acento)', 'var(--verde)', 'var(--ambar)', '#ff7aa8', '#7fd4ff'];
    for (let i = 0; i < 9; i++) {
      const f = el('i', 'faisca'), ang = (i / 9) * Math.PI * 2 + Math.random() * .5, dist = 18 + Math.random() * 16;
      f.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;background:${cores[i % cores.length]}`;
      document.body.append(f);
      f.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist - 6}px)) scale(.2)`, opacity: 0 }],
        { duration: 520 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished.then(() => f.remove(), () => f.remove());
    }
  });
}
const erroPacote = (e) => registrar('aviso', 'pacote da conversa: ' + e);
async function receberMudanca(m) {
  const id = convDoPacote(m);
  if (!id) return;
  const x = (await convDoDisco(id))?.msgs.find((y) => y.id === m.id);
  const ed = Number(m.ed) || 0;
  if (!x || x.de !== m.de || ed <= (x.ed || 0)) return; // só quem escreveu muda a mensagem
  x.ed = ed;
  if (typeof m.sig === 'string' && m.sig.length <= 200) x.sig = m.sig;
  if (m.apagar) { x.apagada = true; x.txt = ''; delete x.anexo; }
  else { const t = texto(m.txt, MAX_TEXTO).trim(); if (!t) return; x.txt = t; }
  const d = eu.dms[m.de];
  if (id.startsWith('p:') && d && convs.get(id).msgs.at(-1) === x) { d.previa = x.apagada ? 'Mensagem apagada' : semTokensEmoji(x.txt).slice(0, 60); salvarEmBreve(); }
  gravarConv(convs.get(id));
  renderConversas();
}
async function receberReacao(m) {
  const id = convDoPacote(m);
  if (!id) return;
  const x = (await convDoDisco(id))?.msgs.find((y) => y.id === m.id);
  const e = texto(m.emoji, 16);
  if (!x || !e) return;
  x.reac ||= {};
  if (!x.reac[e] && Object.keys(x.reac).length >= 20) return;
  const l = x.reac[e] || [];
  x.reac[e] = m.on ? [...new Set([...l, m.de])] : l.filter((y) => y !== m.de);
  if (!x.reac[e].length) delete x.reac[e];
  x.rts = Math.max(x.rts || 0, ateAgora(m.rts) || Date.now());
  gravarConv(convs.get(id));
  if (m.on) reacaoNova = { msg: x.id, emoji: e, t: performance.now(), minha: false };
  renderConversas();
  if (m.on && x.de === eu.id && !ocupado() && !janelaAtiva()) {
    avisoCanto({ pessoa: st.presenca.get(m.de) || { id: m.de, nome: 'Alguém' }, titulo: 'Reação', texto: `Reagiu com ${e} à sua mensagem`, alvo: id });
  }
}

/** Fixar (qualquer um da conversa pode): aparece na faixa "fixadas" em cima da conversa. */
function fixarMsg(id, m) {
  m.fts = Date.now(); m.fix = m.fix ? 0 : m.fts;
  gravarConv(convs.get(id));
  for (const p of destinatarios(id)) enviarDireto(p.ip, p.porta, { tipo: 'msg-fixar', ...marcaConv(id), id: m.id, fix: m.fix, fts: m.fts });
  renderConversas();
}
async function receberFixar(m) {
  const id = convDoPacote(m);
  if (!id) return;
  const x = (await convDoDisco(id))?.msgs.find((y) => y.id === m.id);
  const fts = ateAgora(m.fts);
  if (!x || fts <= (x.fts || 0)) return;
  x.fts = fts; x.fix = Number(m.fix) || 0;
  gravarConv(convs.get(id));
  renderConversas();
}
/** Encaminhar: escolhe a conversa (salas e privadas recentes). */
function encaminharMsg(ancora, m) {
  const anexoOk = !m.anexo || m.de === eu.id || temAnexo.get(m.anexo.nome) > 0;
  const mandar = (dest) => {
    if (!m.txt && !anexoOk) { aviso('Baixe o arquivo antes de encaminhar.', true); return; } // nada iria
    enviarMsg(dest, m.txt, anexoOk ? m.anexo : null, { enc: true }); aviso('Mensagem encaminhada.');
  };
  const itens = [{ rotulo: 'Encaminhar para' }];
  for (const s of salasVisiveis()) itens.push({ texto: s.nome, icone: icone('altoFalante'), acao: () => mandar(convSala(s.id)) });
  const dms = dmsRecentes();
  if (dms.length) itens.push('-', ...dms.map(([pid, d]) => ({ texto: d.nome, icone: icone('pessoa'), acao: () => mandar(convDm(pid)) })));
  for (const p of pessoasVisiveis()) if (!eu.dms[p.id]) itens.push({ texto: p.nome, icone: icone('pessoa'), acao: () => mandar(convDm(p.id)) });
  UI.abrirMenu(ancora instanceof Element ? { ancora } : ancora, itens);
}
// ------------------------------------------------------------ lembrar depois
/** "Amanhã às 9h": de madrugada (antes das 5h) é o 9h de hoje, que é o amanhã de quem ainda não dormiu. */
function amanha9() {
  const d = new Date();
  if (d.getHours() >= 5) d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.getTime();
}
/** Lembrete de uma mensagem: na hora marcada, um aviso que abre a conversa. Fica no perfil (com o app fechado, avisa ao abrir). */
function lembretesValidos() {
  return Array.isArray(eu.lembretes) ? eu.lembretes.filter((l) => l && typeof l.conv === 'string' && l.conv.length <= 80 && typeof l.id === 'string' && Number.isFinite(l.ate)) : [];
}
function menuLembrar(onde, conv, m) {
  const em = (ms) => Date.now() + ms;
  const amanha = amanha9();
  const marcar = (ate) => {
    eu.lembretes = [...lembretesValidos().filter((l) => !(l.conv === conv && l.id === m.id)), { conv, id: m.id, ate, txt: texto(resumoMsg(m), 80), de: m.de }].slice(-30);
    salvarEmBreve();
    aviso('Lembrete às ' + new Date(ate).toLocaleTimeString(eu.idioma === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.', 'ok');
  };
  // já tem lembrete nesta mensagem: mostra a hora e deixa cancelar
  const ja = lembretesValidos().find((l) => l.conv === conv && l.id === m.id);
  const hora = ja && new Date(ja.ate).toLocaleTimeString(eu.idioma === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' });
  UI.abrirMenu(onde, [{ rotulo: 'Lembrar' }, { texto: '20 minutos', acao: () => marcar(em(20 * 60e3)) }, { texto: '1 hora', acao: () => marcar(em(60 * 60e3)) },
    { texto: '3 horas', acao: () => marcar(em(3 * 60 * 60e3)) }, { texto: 'Amanhã às 9h', acao: () => marcar(amanha) },
    ja && '-', ja && { texto: (eu.idioma === 'en' ? 'Cancel reminder · ' : 'Cancelar lembrete · ') + hora, icone: icone('fechar'),
      acao: () => { eu.lembretes = lembretesValidos().filter((l) => l !== ja && !(l.conv === conv && l.id === m.id)); salvarEmBreve(); aviso('Lembrete cancelado.'); } }]);
}
// ------------------------------------------------------------ enviar mais tarde (botão direito no Enviar)
function agendadasValidas() {
  return Array.isArray(eu.agendadas) ? eu.agendadas.filter((a) => a && typeof a.conv === 'string' && a.conv.length <= 80 && typeof a.txt === 'string' && a.txt && Number.isFinite(a.ate)) : [];
}
function menuEnviarDepois(ancora, conv, campo, limpar) {
  const minhas = agendadasValidas().filter((a) => a.conv === conv);
  const t = campo.value.trim();
  const hora = (ms) => new Date(ms).toLocaleTimeString(eu.idioma === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' });
  const agendar = (ate) => {
    eu.agendadas = [...agendadasValidas(), { conv, txt: t.slice(0, MAX_TEXTO), ate, id: crypto.randomUUID().slice(0, 12) }].slice(-20);
    salvarEmBreve(); limpar(); marcarAgendadas();
    aviso('Vai às ' + hora(ate) + '.', 'ok');
  };
  const amanha = amanha9();
  const itens = [];
  if (t) itens.push({ rotulo: 'Enviar mais tarde' }, { texto: '30 minutos', acao: () => agendar(Date.now() + 30 * 60e3) }, { texto: '1 hora', acao: () => agendar(Date.now() + 60 * 60e3) },
    { texto: '3 horas', acao: () => agendar(Date.now() + 3 * 60 * 60e3) }, { texto: 'Amanhã às 9h', acao: () => agendar(amanha) });
  if (minhas.length) {
    if (itens.length) itens.push('-');
    itens.push({ rotulo: 'Agendadas' }, ...minhas.map((a) => ({ texto: hora(a.ate) + ' · ' + a.txt.slice(0, 40), icone: icone('fechar'),
      acao: () => { eu.agendadas = agendadasValidas().filter((x) => x.id !== a.id); salvarEmBreve(); marcarAgendadas(); campo.value = campo.value ? campo.value + '\n' + a.txt : a.txt; campo.dispatchEvent(new Event('input')); aviso('Agendamento cancelado.'); } })));
  }
  if (!itens.length) itens.push({ rotulo: 'Escreva algo para enviar mais tarde' });
  UI.abrirMenu({ ancora }, itens);
}
/** O Enviar ganha um reloginho quando a conversa tem mensagem agendada. */
function marcarAgendadas() {
  const l = agendadasValidas();
  for (const box of document.querySelectorAll('.conversa')) box._enviar?.classList.toggle('tem-agendada', !!box._conv && l.some((a) => a.conv === box._conv));
}
function verAgendadas() {
  const l = agendadasValidas(), agora = Date.now();
  const venceu = l.filter((a) => a.ate <= agora);
  if (!venceu.length) return;
  eu.agendadas = l.filter((a) => a.ate > agora);
  salvarEmBreve(); marcarAgendadas();
  for (const a of venceu) {
    // o app estava fechado na hora: não manda atrasado; volta para o rascunho da conversa
    if (agora - a.ate > 10 * 60e3) {
      guardarRascunho(a.conv, [rascunho(a.conv), a.txt].filter(Boolean).join('\n'));
      // conversa aberta: o campo mostra o rascunho novo (senão a próxima tecla gravava o antigo por cima)
      for (const box of document.querySelectorAll('.conversa')) if (box._conv === a.conv && box._campo) { box._campo.value = rascunho(a.conv); box._campo.dispatchEvent(new Event('input')); }
      aviso(eu.idioma === 'en' ? 'A scheduled message was not sent (the app was closed). It is back in the draft.' : 'Uma mensagem agendada não foi enviada (o app estava fechado). Ela voltou para o rascunho.');
      continue;
    }
    if (a.conv.startsWith('g:') && !eu.dms[a.conv]) continue; // saiu do grupo
    enviarMsg(a.conv, a.txt).catch((e) => registrar('aviso', 'agendada: ' + e));
  }
}

/** Chamado a cada 15 s (rede.js): os lembretes que venceram. */
function verLembretes() {
  verAgendadas(); verSilencios();
  const l = lembretesValidos(), agora = Date.now();
  const venceu = l.filter((x) => x.ate <= agora);
  if (!venceu.length) return;
  eu.lembretes = l.filter((x) => x.ate > agora);
  salvarEmBreve();
  for (const x of venceu) {
    // a mensagem foi apagada (para todos ou só aqui): o lembrete não mostra o texto dela
    const c = convs.get(x.conv), alvo = c?.carregada && c.msgs.find((y) => y.id === x.id);
    if (alvo?.apagada || c?.ocultas.has(x.id)) continue;
    const quem = x.de === eu.id ? { nome: eu.nome, cor: eu.cor } : st.presenca.get(x.de) || eu.conhecidos[x.de] || {};
    som('chegou');
    aviso('Lembrete: ' + (x.txt || 'mensagem'), 'ok');
    avisoCanto({ pessoa: { ...quem, id: x.de }, titulo: eu.idioma === 'en' ? 'Reminder' : 'Lembrete', texto: x.txt || '', alvo: x.conv + '#msg=' + x.id });
    invoke('piscar_barra').catch(() => {});
  }
}

/** Mensagem de um canal ou grupo: abre a conversa privada com quem mandou, já respondendo a ela. */
async function responderEmParticular(m) {
  await abrirDm(m.de);
  const box = $('conversa-dm');
  if (box?._conv === convDm(m.de)) responderMsg(box, m);
}
/** Responder: guarda a mensagem no painel e mostra a faixa "Respondendo a ..." em cima do campo. */
function responderMsg(box, m) {
  box._resp = { id: m.id, nome: m.de === eu.id ? eu.nome : st.presenca.get(m.de)?.nome || m.nome, txt: semFormatacao(semTokensEmoji(m.txt || (m.anexo ? m.anexo.original : ''))).slice(0, 120) };
  renderResposta(box);
  box._campo.focus();
}
function renderResposta(box) {
  const r = box._resp;
  box._respBarra.classList.toggle('oculto', !r);
  if (!r) return;
  const fechar = botaoIcone('fechar', 'Cancelar');
  fechar.onclick = () => { box._resp = null; renderResposta(box); };
  const t = el('span', 'txt'); t.append('Respondendo a ', el('b', '', r.nome), r.txt ? ` · ${r.txt}` : '');
  box._respBarra.replaceChildren(t, fechar);
}
/** Arquivos colados ou soltos no chat: ficam numa faixa em cima do campo e só vão ao apertar Enviar. */
function adicionarPendentes(box, arquivos) {
  for (const f of arquivos) {
    if (box._pend.length >= 10) break;
    box._pend.push({ f, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : null });
  }
  renderPendentes(box);
  box._campo.focus();
}
function limparPendentes(box) {
  for (const p of box._pend) if (p.url) URL.revokeObjectURL(p.url);
  box._pend = [];
  renderPendentes(box);
}
async function editarPendente(box, p) {
  let bmp;
  try { bmp = await createImageBitmap(p.f); } catch { aviso('Não foi possível abrir a imagem.', true); return; }
  const cv = await editarImagem(bmp, { titulo: 'Editar imagem', botao: 'Pronto' });
  bmp.close();
  if (!cv) return;
  const tipo = cv._semFundo ? 'image/png' : 'image/webp';
  const blob = await new Promise((ok) => cv.toBlob(ok, tipo, 0.9));
  if (!blob) return;
  const nome = (p.f.name || 'imagem').replace(/\.[a-z0-9]+$/i, '') + (tipo === 'image/png' ? '.png' : '.webp');
  URL.revokeObjectURL(p.url);
  p.f = new File([blob], nome, { type: tipo }); p.url = URL.createObjectURL(blob);
  renderPendentes(box);
}
function renderPendentes(box) {
  const barra = box._pendBarra;
  barra.classList.toggle('oculto', !box._pend.length);
  barra.replaceChildren(...box._pend.map((p) => {
    const item = el('div', 'pend' + (p.url ? ' img' : ''));
    if (p.url) {
      const i = el('img'); i.src = p.url; i.alt = ''; item.append(i);
      // clicar abre o editor (girar, cortar, tirar fundo); GIF fica como está (perderia a animação)
      if (p.f.type !== 'image/gif') { item.classList.add('editavel'); item.title = 'Editar'; i.onclick = () => editarPendente(box, p); }
    } else item.append(icone('clipe'), el('span', 'nome', p.f.name || 'arquivo'));
    if (!item.title) item.title = p.f.name || '';
    const x = botaoIcone('fechar', 'Tirar');
    x.classList.add('pend-x');
    x.onclick = () => { if (p.url) URL.revokeObjectURL(p.url); box._pend = box._pend.filter((y) => y !== p); renderPendentes(box); box._campo.focus(); };
    item.append(x);
    return item;
  }));
}
function irParaMsg(box, msgId) {
  const sel = `.msg[data-id="${CSS.escape(msgId)}"]`;
  let alvo = box._msgs.querySelector(sel);
  // a lista mostra só as últimas: se a mensagem está carregada mas fora da tela, abre o bastante para ela aparecer
  if (!alvo && box._conv) {
    const c = convs.get(box._conv), pos = c ? c.msgs.findIndex((m) => m.id === msgId) : -1;
    if (pos >= 0) { box._limite = Math.max(box._limite || 0, c.msgs.length - pos + 20); desenharPainel(box, box._conv); alvo = box._msgs.querySelector(sel); }
  }
  if (!alvo) { aviso('Essa mensagem não está mais no histórico.'); return; }
  alvo.scrollIntoView({ block: 'center', behavior: UI.semMovimento() ? 'auto' : 'smooth' });
  alvo.classList.remove('destacada'); void alvo.offsetWidth; alvo.classList.add('destacada');
}

/** As reações rápidas: as que você mais usou por último na frente, completando com as de sempre. */
const REACOES_PADRAO = ['👍', '❤️', '😂', '😮', '😢', '🔥'];
function reacoesRapidas() {
  const rec = Array.isArray(eu.reacRec) ? eu.reacRec.filter((x) => typeof x === 'string' && x.length <= 16) : [];
  // o 👍 das de sempre já vem no tom de pele escolhido; um tom usado antes não duplica
  const lista = [];
  for (const e of [...rec, ...REACOES_PADRAO.map((x) => comTom(x))]) if (!lista.some((x) => semTom(x) === semTom(e))) lista.push(e);
  return lista.slice(0, 6);
}
function lembrarReacao(e) {
  if (typeof e !== 'string' || !e || e.length > 16) return;
  eu.reacRec = [e, ...(Array.isArray(eu.reacRec) ? eu.reacRec : []).filter((x) => x !== e)].slice(0, 6);
  salvarEmBreve();
}
/** Escolher uma reação: as rápidas e o seletor completo. */
function escolherReacao(ancora, id, m) {
  const rapidas = reacoesRapidas();
  const linha = el('div', 'reacoes-rapidas');
  for (const e of rapidas) { const b = el('button', 'emoji-b', e); b.type = 'button'; b.onclick = () => { UI.fecharMenu(); lembrarReacao(e); reagir(id, m, e); }; linha.append(b); }
  const mais = el('button', 'emoji-b mais', '+'); mais.type = 'button'; mais.title = 'Mais emojis';
  // o seletor completo escreve num campo escondido; cada emoji escolhido vira reação
  mais.onclick = () => {
    UI.fecharMenu();
    document.querySelector('input.campo-reacao')?.remove(); // o de uma escolha que ficou sem emoji
    const campo = el('input', 'campo-reacao'); campo.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
    document.body.append(campo);
    campo.addEventListener('input', () => { if (campo.value) { lembrarReacao(campo.value); reagir(id, m, campo.value); campo.remove(); fecharEmojis(); } });
    abrirEmojis(ancora, campo);
  };
  linha.append(mais);
  UI.abrirMenu({ ancora }, [{ elemento: linha }]);
}

async function receberRecibo(m, tipo) {
  const de = m.de;
  const id = convDoPacote(m);
  if (!id) return;
  const c = await convDoDisco(id);
  if (!c || !Array.isArray(m.ids)) return;
  if (typeof de !== 'string' || CHAVE_PROIBIDA.has(de)) return;
  const ids = new Map(m.ids.slice(0, 200).map((x, i) => [x, Array.isArray(m.tss) ? tsRecibo(m.tss[i]) : 0]));
  const quando = tsRecibo(m.ts) || Date.now(); // a hora que o outro PC mandou (o visto pode ter ficado guardado)
  let mudou = false;
  for (const x of c.msgs) {
    if (x.de !== eu.id || !ids.has(x.id)) continue;
    const t = Math.max(x.ts, ids.get(x.id) || quando);
    for (const k of tipo === 'vist' ? ['entr', 'vist'] : ['entr']) {
      x[k] ||= [];
      if (!x[k].includes(de)) { x[k].push(de); mudou = true; }
      if (x.mudPend?.includes(de)) { x.mudPend = x.mudPend.filter((y) => y !== de); if (!x.mudPend.length) delete x.mudPend; mudou = true; }
      const kt = k + 'Ts';
      if (!x[kt]?.[de] || t < x[kt][de]) { (x[kt] ||= {})[de] = t; mudou = true; }
    }
  }
  if (mudou) {
    gravarConv(c);
    const d = ehPriv(id) && eu.dms[chavePriv(id)];
    if (d) { d.pend = c.msgs.some((x) => x.de === eu.id && (x.mudPend?.length || (x.para || []).some((y) => !(x.entr || []).includes(y)))); salvarEmBreve(); }
    renderConversas();
  }
}

/** A conversa está na tela: avisa a quem mandou que foi vista. */
function marcarVistas(id) {
  const c = convs.get(id);
  if (!c) return;
  marcarLinhaNovas(id, c);
  const porPessoa = new Map();
  for (const x of c.msgs) {
    if (x.de === eu.id || x.lida) continue;
    x.lida = true;
    if (!porPessoa.has(x.de)) porPessoa.set(x.de, []);
    porPessoa.get(x.de).push(x.id);
  }
  const nlDm = ehPriv(id) && eu.dms[chavePriv(id)]?.nl;
  if (!porPessoa.size && !nlDm && !st.naoLidasSala?.has(id)) return;
  gravarConv(c);
  for (const [de, ids] of leituraLigada(id) ? porPessoa : []) {
    const p = st.presenca.get(de);
    if (p?.porta) enviarDireto(p.ip, p.porta, { tipo: 'msg-visto', ids: ids.slice(-200), ts: Date.now(), ...marcaConv(id) });
    else if (eu.conhecidos[de]) juntarVistosPend(de, id, ids); // offline: guarda (com a hora da leitura) e manda quando voltar
  }
  if (nlDm) { eu.dms[chavePriv(id)].nl = 0; salvarEmBreve(); }
  if (id.startsWith('s:')) { st.naoLidasSala?.delete(id); st.mencoesSala?.delete(id); }
  renderConversas();
}
addEventListener('focus', () => { st.voltouEm = Date.now(); const id = convVisivel(); if (id) marcarVistas(id); });
document.addEventListener('visibilitychange', () => { const id = convVisivel(); if (id && janelaAtiva()) { st.voltouEm = Date.now(); marcarVistas(id); } });
/** "Novas mensagens": ao abrir uma conversa (ou voltar à janela) com mensagens não lidas, uma linha marca onde elas começam.
 *  Lendo com a conversa aberta, não aparece. Some ao trocar de conversa ou ao responder. */
function marcarLinhaNovas(id, c) {
  const primeira = c.msgs.find((x) => x.de !== eu.id && !x.lida && !x.cham && !x.ev);
  if (!primeira) return;
  const recente = (t) => t && Date.now() - t < 5000;
  st.novasDe ||= new Map();
  if (st.novasDe.has(id) && !recente(st.voltouEm)) return; // já marcada (voltar à janela com mais novas move a linha)
  const box = [...document.querySelectorAll('.conversa')].find((x) => x._conv === id && x.offsetParent);
  if (box && (recente(box._trocouEm) || recente(st.voltouEm))) st.novasDe.set(id, primeira.id);
}

function avisarNova(id, m, p, n = 1, nm = mencionaEu(m.txt) ? 1 : 0) {
  if (id.startsWith('s:')) {
    st.naoLidasSala ||= new Map();
    st.naoLidasSala.set(id, (st.naoLidasSala.get(id) || 0) + n);
    if (nm) (st.mencoesSala ||= new Map()).set(id, (st.mencoesSala.get(id) || 0) + nm);
  }
  // silenciada (essa conversa ou todas) ou ocupado: só o contador. Menção a você avisa mesmo na conversa silenciada
  if (ocupado() || eu.avisarMsgs === false || (silenciada(id) && !mencionaEu(m.txt))) return;
  som('msg');
  if (!janelaAtiva()) {
    const corpo = resumoMsg(m);
    avisoCanto({ pessoa: p, titulo: id.startsWith('s:') ? nomeSala(id.slice(2)) : 'Nova mensagem', texto: corpo.slice(0, 140), alvo: id });
    if (ehPriv(id) || mencionaEu(m.txt)) invoke('piscar_barra').catch(() => {}); // privada ou menção: pisca na barra de tarefas
  }
}

// ------------------------------------------------------------ aviso no canto da tela (janelinha)
/** Mostra a janelinha do RVC! no canto da tela, nas cores do tema. alvo: conversa que abre ao clicar. */
function avisoCanto({ pessoa, titulo, texto: txt, alvo = '', cutucada = false, chamada = false }) {
  if (souCopiaTeste() && !window.__testeAviso) return; // cópias de teste não mostram aviso
  const p = pessoa || {};
  invoke('mostrar_aviso', { dados: {
    titulo: `RVC! · ${titulo}`, nome: p.nome || '', texto: txt || '', alvo, cutucada, chamada,
    cor: p.cor || '#ffc857', foto: fotoDe(p) || null, formato: formatoDe(p),
    tema: document.documentElement.classList.contains('grafite') ? 'grafite' : document.documentElement.dataset.tema, icone: iconeAtual(), gel: document.documentElement.classList.contains('botoes-gel'),
  } }).catch((e) => registrar('aviso', 'aviso na tela: ' + e));
}
// ------------------------------------------------------------ cutucar (chamar a atenção de alguém)
const cutucadas = new Map(); // "env:id" / "rec:id" -> quando
function cutucar(p) {
  if (!p?.porta) return;
  if (Date.now() - (cutucadas.get('env:' + p.id) || 0) < 10000) { aviso('Espere um pouco para cutucar de novo.'); return; }
  cutucadas.set('env:' + p.id, Date.now());
  enviarDireto(p.ip, p.porta, { tipo: 'cutucar' });
  aviso(`Você cutucou ${p.nome}.`);
  anotarCutucada(p.id, 'env');
}
/** A cutucada fica na conversa com a pessoa, dos dois lados, com dia e hora. */
async function anotarCutucada(pessoa, dir) {
  garantirDm(pessoa);
  const c = await carregarConv(convDm(pessoa));
  const agora = Date.now();
  c.msgs.push({ id: 'cu-' + crypto.randomUUID().slice(0, 12), de: '', nome: '', cor: '#888888', ts: agora, txt: '', cut: dir });
  Object.assign(eu.dms[pessoa], { ts: agora, previa: dir === 'env' ? 'Você cutucou' : 'Te cutucou' });
  if (dir === 'rec' && !(convVisivel() === convDm(pessoa) && janelaAtiva())) eu.dms[pessoa].nl = (eu.dms[pessoa].nl || 0) + 1;
  salvarEmBreve(); gravarConv(c); renderConversas();
}
function desenharCutucada(m, conv) {
  const d = el('div', 'msg-chamada cutucada ' + m.cut);
  d.dataset.id = m.id;
  const ic = el('span', 'ic'); ic.append(icone('cutucar'));
  const quem = st.presenca.get(conv?.slice(2))?.nome || eu.dms[conv?.slice(2)]?.nome || 'A pessoa';
  const dt = new Date(m.ts);
  const quando = dt.toLocaleDateString(local(), { day: '2-digit', month: '2-digit', year: dt.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) + ' às ' + hora(m.ts);
  d.append(ic, el('span', '', m.cut === 'env' ? `Você cutucou ${quem} · ${quando}` : `${quem} te cutucou · ${quando}`));
  return d;
}
function receberCutucada(m) {
  const p = st.presenca.get(m.de);
  if (!p || Date.now() - (cutucadas.get('rec:' + m.de) || 0) < 10000) return; // no máximo uma a cada 10 s
  cutucadas.set('rec:' + m.de, Date.now());
  registrar('info', 'cutucada recebida');
  anotarCutucada(m.de, 'rec');
  if (ocupado()) return; // ocupado: sem notificações
  som('cutucada');
  invoke('tremer_janela').catch(() => {});
  UI.animar(document.querySelector('.app'), [0, -10, 10, -8, 8, -5, 5, -2, 0].map((x, k) => ({ transform: `translate(${x}px, ${k % 2 ? 1 : -1}px)` })), { duration: 420, easing: 'linear' });
  if (!janelaAtiva()) avisoCanto({ pessoa: p, titulo: 'Cutucada', texto: 'Te cutucou!', alvo: convDm(p.id), cutucada: true });
  else aviso(`${p.nome} te cutucou!`);
}

// botões da ligação na janelinha do canto
listen('aviso-acao', (e) => {
  if (!st.convite || !$('dlg-convite').open) return;
  if (e.payload === 'atender') $('dlg-convite').close('sim');
  else if (e.payload === 'recusar') $('dlg-convite').close('nao');
});
listen('aviso-clicado', async (e) => {
  // "conversa#msg=mensagem" (lembrete): abre e vai até a mensagem
  const bruto = String(e.payload || ''), k = bruto.lastIndexOf('#msg=');
  const [alvo, msgId] = k > 0 ? [bruto.slice(0, k), bruto.slice(k + 5)] : [bruto, ''];
  if (ehPriv(alvo)) await abrirDm(chavePriv(alvo));
  else if (alvo.startsWith('s:')) await abrirChatSala({ id: alvo.slice(2), nome: nomeSala(alvo.slice(2)) });
  else return;
  if (!msgId) return;
  setTimeout(() => {
    const box = [...document.querySelectorAll('.conversa')].find((b) => b._conv === alvo && b._msgs);
    if (box) irParaMsg(box, msgId);
  }, 350);
});

// ------------------------------------------------------------ silenciar e contador de não lidas (barra de tarefas e bandeja)
const silAgora = (id) => (eu.silenciadas || []).includes(id) && !(eu.silAte?.[id] <= Date.now());
/** Conversa silenciada: ela mesma, ou o servidor inteiro (canais do servidor silenciado ficam quietos, menção ainda avisa). */
const silenciada = (id) => silAgora(id) || (typeof id === 'string' && id.startsWith('s:') && silAgora('srv:' + servidorDoCanal(id.slice(2))));
/** Item de menu de silenciar/avisar, com a hora em que o silêncio acaba na dica. */
function itemSilenciar(id, [silenciar, avisar] = ['Silenciar mensagens', 'Avisar mensagens']) {
  const sil = silAgora(id), ate = eu.silAte?.[id], d = new Date(ate);
  const dica = !sil || !(ate > Date.now()) ? undefined
    : d.toDateString() === new Date().toDateString() ? 'Até ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Até amanhã';
  return { texto: sil ? avisar : silenciar, icone: icone(sil ? 'altoFalante' : 'somPcOff'), dica, acao: () => alternarSilenciarConv(id) };
}
/** Silêncio com hora para acabar: tira da lista quando passa (a cada 15 s, junto dos lembretes). */
function verSilencios() {
  const a = eu.silAte;
  if (!a || typeof a !== 'object') return;
  const fim = Object.keys(a).filter((k) => !(a[k] > Date.now()));
  if (!fim.length) return;
  eu.silenciadas = (eu.silenciadas || []).filter((x) => !fim.includes(x));
  for (const k of fim) delete a[k];
  salvarEmBreve(); atualizarAvisos(true); renderConversas();
}
function alternarSilenciarConv(id, ate) {
  if (!silAgora(id) && ate === undefined) {
    // silenciar: por quanto tempo (abre onde estava o item do menu)
    const am = amanha9() - 3600e3;
    return UI.abrirMenu(UI.posItem(), [{ rotulo: 'Silenciar' }, { texto: '1 hora', acao: () => alternarSilenciarConv(id, Date.now() + 60 * 60e3) },
      { texto: '8 horas', acao: () => alternarSilenciarConv(id, Date.now() + 8 * 60 * 60e3) }, { texto: 'Até amanhã', acao: () => alternarSilenciarConv(id, am) },
      { texto: 'Até eu reativar', acao: () => alternarSilenciarConv(id, 0) }]);
  }
  const l = (eu.silenciadas || []).filter((x) => x !== id);
  eu.silAte = Object.fromEntries(Object.entries(eu.silAte && typeof eu.silAte === 'object' ? eu.silAte : {}).filter(([k, v]) => k !== id && l.includes(k) && Number.isFinite(v)));
  if (silAgora(id)) eu.silenciadas = l;
  else { eu.silenciadas = [...l, id].slice(-100); if (ate > Date.now()) eu.silAte[id] = ate; }
  salvarEmBreve();
  atualizarAvisos(true);
  renderConversas();
  if (id.startsWith('srv:')) { render(); renderDocaServidor(); } // bolinha e @ do servidor na barra
}
function totalNaoLidas() {
  if (eu.avisarMsgs === false) return 0;
  let n = 0;
  for (const [id, d] of Object.entries(eu.dms)) if (!silenciada(convDm(id))) n += d.nl || 0;
  const visiveis = new Set([...salasVisiveis().map((s) => 's:' + s.id), 's:' + st.sala]);
  for (const [id, x] of st.naoLidasSala || []) if (visiveis.has(id)) n += silenciada(id) ? st.mencoesSala?.get(id) || 0 : x; // silenciada: só as menções
  return n;
}
let avisosAtuais = -1, iconeBandeja = null;
function atualizarAvisos(forcar = false) {
  const n = totalNaoLidas();
  if (n === avisosAtuais && !forcar) return;
  avisosAtuais = n;
  if (!n) { invoke('avisos_mensagens', { n: 0, barra: null, bandeja: null }).catch(() => {}); return; }
  const png = (cv) => Array.from(Uint8Array.from(atob(cv.toDataURL('image/png').split(',')[1]), (c) => c.charCodeAt(0)));
  const txt = n > 9 ? '9+' : String(n);
  // número sobre o ícone da barra de tarefas
  const a = document.createElement('canvas'); a.width = a.height = 32;
  const g = a.getContext('2d');
  g.fillStyle = '#e5484d'; g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#fff'; g.font = `bold ${txt.length > 1 ? 15 : 19}px Segoe UI`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 16, 17);
  // bandeja: o ícone do app com uma bolinha vermelha
  const desenharBandeja = () => {
    const b = document.createElement('canvas'); b.width = b.height = 32;
    const h = b.getContext('2d');
    h.drawImage(iconeBandeja, 0, 0, 32, 32);
    h.fillStyle = '#e5484d'; h.beginPath(); h.arc(24, 8, 7.5, 0, Math.PI * 2); h.fill();
    h.strokeStyle = '#fff'; h.lineWidth = 1.5; h.stroke();
    invoke('avisos_mensagens', { n, barra: png(a), bandeja: png(b) }).catch(() => {});
  };
  if (iconeBandeja?.complete) desenharBandeja();
  else { iconeBandeja = new Image(); iconeBandeja.onload = desenharBandeja; iconeBandeja.src = `img/rvc-${iconeAtual()}-128.png`; }
}

// ------------------------------------------------------------ histórico da sala (quem chega vê o que já foi dito)
async function pedirHistorico(sala) {
  const c = await carregarConv(convSala(sala));
  const desde = c.msgs.length ? c.msgs[c.msgs.length - 1].ts - 60000 : 0;
  const todos = destinatarios(convSala(sala));
  const primeiro = [...todos.filter((p) => p.sala === sala), ...todos.filter((p) => p.sala !== sala)];
  for (const p of primeiro.slice(0, 3)) enviarDireto(p.ip, p.porta, { tipo: 'hist-pedir', salaId: sala, desde });
}
async function responderHistorico(m, ip) {
  if (typeof m.salaId !== 'string' || m.salaId.length > 64) return;
  const p = st.presenca.get(m.de);
  if (!p?.porta || !doServidor(p, servidorDoCanal(m.salaId))) return; // canal de servidor criado: só para quem é dele
  // sala escondida (privada): só para quem está nela; e só salas que eu conheço (nada de ler do disco por id inventado)
  if (m.salaId === st.sala ? st.privada && p.sala !== st.sala && !st.pares.has(p.id) : !salaConhecida(m.salaId)) return;
  const c = await carregarConv(convSala(m.salaId));
  const desde = Number(m.desde) || 0;
  let msgs = c.msgs.filter((x) => Math.max(x.ts, x.ed || 0, x.rts || 0) > desde).slice(-200).map(campos);
  while (msgs.length && JSON.stringify(msgs).length > 400000) msgs = msgs.slice(Math.ceil(msgs.length / 4));
  if (msgs.length) enviarDireto(ip, p.porta, { tipo: 'hist', salaId: m.salaId, msgs });
}
async function receberHistorico(m) {
  if (typeof m.salaId !== 'string' || m.salaId.length > 64 || !Array.isArray(m.msgs)) return;
  // as mesmas regras de uma mensagem nova: cópia de teste não escreve no app de verdade, sala escondida que não é minha não entra
  const p = st.presenca.get(m.de);
  if (!p || (p.teste && !souCopiaTeste())) return;
  if (m.salaId !== st.sala && !salaConhecida(m.salaId)) return;
  if (!doServidor(p, servidorDoCanal(m.salaId))) return;
  const id = convSala(m.salaId);
  let lista = m.msgs.slice(0, 200).map(msgValida).filter((x) => x?.de); // sem autor (registro de chamada) só existe localmente
  // mensagens de outras pessoas, repassadas por quem respondeu: só ficam as que conferem com a assinatura do autor
  lista = await filtrarAssinadas(lista);
  for (const x of lista) { x.fonte = m.de; x.lida = convVisivel() === id; }
  const c = await carregarConv(id);
  const novas = juntar(c, lista, m.de);
  if (novas.length || novas.mudou) { gravarConv(c); renderConversas(); }
  // chegou pelo histórico (quem estava fora há mais de uma hora): o autor recebe o recibo de entrega, senão via "Não enviada"
  if (c.carregada && novas.length) {
    const porAutor = new Map();
    for (const x of novas) if (x.de !== eu.id) (porAutor.get(x.de) || porAutor.set(x.de, []).get(x.de)).push(x.id);
    for (const [a, ids] of porAutor) { const q = st.presenca.get(a); if (q?.porta) enviarDireto(q.ip, q.porta, { tipo: 'msg-ok', ids: ids.slice(-200), ts: Date.now(), ...marcaConv(id) }); }
  }
  if (novas.length && typeof provasDoHistorico === 'function') provasDoHistorico(novas);
}

// ------------------------------------------------------------ digitando
const digitando = new Map(); // conv -> Map(pessoa -> até quando)
function receberDigitando(m) {
  const id = convDoPacote(m);
  if (!id) return;
  if (!digitando.has(id)) digitando.set(id, new Map());
  digitando.get(id).set(m.de, Date.now() + 4500);
  renderDigitando();
  setTimeout(renderDigitando, 4600);
}
let ultimoDigitando = 0;
function avisarDigitando(id) {
  if (Date.now() - ultimoDigitando < 3000) return;
  ultimoDigitando = Date.now();
  for (const p of destinatarios(id)) enviarDireto(p.ip, p.porta, { tipo: 'digitando', ...marcaConv(id) });
}

// ------------------------------------------------------------ conversas privadas recentes (embaixo das salas)
function lembrarDm(pessoa, m, recebida = false, n = 1) {
  const p = st.presenca.get(pessoa) || eu.conhecidos[pessoa] || {};
  const d = eu.dms[pessoa] || { nl: 0 };
  d.nome = p.nome || d.nome || 'Sem nome'; d.cor = corValida(p.cor || d.cor); d.ts = m.ts;
  d.previa = (m.de === eu.id ? (eu.idioma === 'en' ? 'You: ' : 'Você: ') : '') + resumoMsg(m).slice(0, 60);
  if (recebida && !(convVisivel() === convDm(pessoa) && janelaAtiva())) d.nl = (d.nl || 0) + n;
  if (m.de === eu.id) d.pend = true;
  eu.dms[pessoa] = d;
  salvarEmBreve();
}
function dmsValidas(o) {
  const r = {};
  if (!o || typeof o !== 'object') return r;
  for (const [id, d] of Object.entries(o).slice(0, 100)) {
    if (id.length > 64 || !d || typeof d !== 'object') continue;
    r[id] = { nome: texto(d.nome, 32) || 'Sem nome', cor: corValida(d.cor), ts: Number(d.ts) || 0, previa: texto(d.previa, 80), nl: Math.max(0, Number(d.nl) | 0), pend: !!d.pend, ...(d.fixa === true && { fixa: true }) };
    if (id.startsWith('g:')) { const mb = membrosValidos(d.membros, 1); if (!mb) { delete r[id]; continue; } r[id].membros = mb; }
  }
  return r;
}
/** As conversas da lista: as fixadas no topo (até 5), depois as mais recentes. */
const FIXAS_MAX = 5;
function dmsRecentes() {
  const l = Object.entries(eu.dms).sort((a, b) => (b[1].fixa === true) - (a[1].fixa === true) || b[1].ts - a[1].ts);
  return l.slice(0, Math.max(12, l.filter(([, d]) => d.fixa === true).length));
}
/** Item "Fixar conversa" / "Desafixar conversa" do botão direito. */
function itemFixarConv(pessoa) {
  const d = eu.dms[pessoa];
  if (!d) return null;
  return { texto: d.fixa ? 'Desafixar conversa' : 'Fixar conversa', icone: icone('fixar'), acao: () => {
    if (!d.fixa && Object.values(eu.dms).filter((x) => x.fixa).length >= FIXAS_MAX) { aviso(`Até ${FIXAS_MAX} conversas fixadas.`, true); return; }
    if (d.fixa) delete d.fixa; else d.fixa = true;
    salvarEmBreve(); renderConversas();
  } };
}

function renderListaConversas() {
  const box = $('lista-conversas');
  // envelope: aberto mostra as conversas, fechado esconde
  const env = $('btn-envelope');
  const aberto = eu.conversasVisiveis !== false;
  const novas = aberto ? 0 : Object.values(eu.dms).reduce((s, d) => s + (d.nl || 0), 0);
  if (env._aberto !== aberto || env._novas !== novas) {
    env._aberto = aberto; env._novas = novas;
    env.replaceChildren(icone(aberto ? 'envelopeAberto' : 'envelope'), el('span', 'rotulo-secao', 'Conversas'));
    if (novas) env.append(el('span', 'env-novas', `${novas > 99 ? '99+' : novas} ${novas === 1 ? 'nova' : 'novas'}`));
    env.title = aberto ? 'Esconder as conversas' : 'Mostrar as conversas';
    env.setAttribute('aria-expanded', String(aberto));
  }
  // abrir/fechar pelo envelope: a lista desce ou sobe (antes aparecia e sumia de uma vez)
  if (box._aberto !== undefined && box._aberto !== aberto && !UI.semMovimento()) {
    if (aberto) { box.classList.remove('oculto'); UI.animar(box, [{ opacity: 0, transform: 'translateY(-8px)', maxHeight: '0px' }, { opacity: 1, transform: 'none', maxHeight: box.scrollHeight + 'px' }], { duration: 280, easing: UI.SUAVE }); }
    else UI.animar(box, [{ opacity: 1, transform: 'none', maxHeight: box.offsetHeight + 'px' }, { opacity: 0, transform: 'translateY(-8px)', maxHeight: '0px' }], { duration: 200, easing: 'ease-in' }).finished.then(() => { if (eu.conversasVisiveis === false) box.classList.add('oculto'); }, () => {});
  } else box.classList.toggle('oculto', !aberto);
  box._aberto = aberto;
  const lista = dmsRecentes();
  $('topo-conversas').classList.toggle('oculto', !lista.length && !Object.keys(eu.conhecidos).length);
  const ultimaMinha = (id) => { const c = convs.get(convDm(id)); if (!c?.carregada) { if (!falhouHaPouco(c)) carregarConv(convDm(id)).then(() => renderListaConversas()); return null; } const m = c.msgs.findLast((x) => !x.cham && !x.cut); return m?.de === eu.id && !m.apagada ? m : null; };
  const recibos = lista.map(([id]) => { const m = ultimaMinha(id); return m ? estadoRecibo(m, convDm(id)) : ''; });
  const rascDe = (id) => (st.dm === id ? '' : rascunho(convDm(id)).replace(/\s+/g, ' ').trim().slice(0, 80));
  const chave = JSON.stringify([lista, st.dm, lista.map(([id]) => rascDe(id)), st.fotos.size, [...st.presenca.keys()].filter((k) => eu.dms[k]), recibos, new Date().toDateString()]);
  if (box._chave === chave) return;
  box._chave = chave;
  // a lista é refeita: guarda onde cada conversa estava (para deslizar até o lugar novo) e quem tinha o foco do teclado
  const antes = new Map([...box.children].map((x) => [x.dataset.id, x.offsetTop]));
  const focada = box.contains(document.activeElement) ? document.activeElement.closest('.conv-item')?.dataset.id : null;
  box.replaceChildren(...lista.map(([id, d]) => {
    const on = st.presenca.get(id), grupo = id.startsWith('g:');
    const item = el('div', 'conv-item' + (st.dm === id ? ' atual' : '') + (d.nl ? ' nova' : ''));
    item.dataset.id = id; item.tabIndex = 0; item.setAttribute('role', 'button');
    const w = el('span', 'av-wrap' + (on || grupo ? '' : ' off-av'));
    w.append(grupo ? avatarGrupo(d, 'm') : avatar({ id, nome: d.nome, cor: d.cor, fotoId: on?.fotoId || eu.conhecidos[id]?.fotoId }, 'm'));
    if (on) w.append(pontoStatus(on.status));
    const info = el('div', 'info');
    const ult = el('span', 'ultima');
    const minha = ultimaMinha(id), rasc = rascDe(id);
    if (rasc) ult.append(el('span', 'rasc', eu.idioma === 'en' ? 'Draft: ' : 'Rascunho: '), rasc);
    else {
      if (minha) { const rc = recibo(minha, convDm(id), true); if (rc) ult.append(rc); }
      ult.append(d.previa);
    }
    const cab = el('div', 'cab'); cab.append(el('span', 'nome', d.nome));
    if (d.fixa) { const f = el('span', 'conv-fixa'); f.append(icone('fixar')); f.dataset.dica = 'Fixada'; cab.append(f); }
    if (silenciada(convDm(id))) {
      const s = el('span', 'conv-mudo'); s.append(icone('somPcOff'));
      const ate = eu.silAte?.[convDm(id)];
      s.dataset.dica = ate ? 'Silenciada|Até ' + new Date(ate).toLocaleTimeString(eu.idioma === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Silenciada';
      cab.append(s);
    }
    if (d.ts) { const q = el('span', 'quando', quandoLista(d.ts)); q.dataset.dica = dataCompleta(d.ts); cab.append(q); }
    info.append(cab, ult);
    item.append(w, info);
    { const c = contador('dm:' + id, d.nl || 0); if (c) item.append(c); }
    item.onclick = () => abrirDm(id);
    item.onkeydown = (e) => {
      if (e.target !== item) return;
      if (e.key === 'Enter') abrirDm(id);
      else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); const r = item.getBoundingClientRect(); menuPessoa({ x: r.left + 24, y: r.bottom }, id, item); }
    };
    return item;
  }));
  if (focada) [...box.children].find((x) => x.dataset.id === focada)?.focus({ preventScroll: true });
  // mensagem nova sobe a conversa para o topo: ela e as outras deslizam (a nova na lista aparece de leve)
  if (antes.size && !UI.semMovimento() && box.offsetParent) for (const x of box.children) {
    const y0 = antes.get(x.dataset.id);
    if (y0 == null) UI.animar(x, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: UI.SUAVE });
    else if (Math.abs(y0 - x.offsetTop) > 2) UI.animar(x, [{ transform: `translateY(${y0 - x.offsetTop}px)` }, { transform: 'none' }], { duration: 420, easing: UI.MOLA });
  }
}
function chaveConversasTrilho() { return JSON.stringify([dmsRecentes().map(([id, d]) => [id, d.nl, d.nome, d.cor, !!st.presenca.get(id)]), st.dm]); }
function itensConversasTrilho() {
  return dmsRecentes().slice(0, 6).map(([id, d]) => {
    const on = st.presenca.get(id);
    const t = el('span', 't-pessoa' + (on || id.startsWith('g:') ? '' : ' off') + (st.dm === id ? ' atual' : ''));
    t.dataset.id = id;
    const w = el('span', 'av-wrap'); w.append(id.startsWith('g:') ? avatarGrupo(d, 'p') : avatar({ id, nome: d.nome, cor: d.cor, fotoId: on?.fotoId || eu.conhecidos[id]?.fotoId }, 'p'));
    t.append(w);
    { const c = contador('t:' + id, d.nl || 0, 'naolidas', String(d.nl)); if (c) t.append(c); }
    t.title = d.nome; t.onclick = () => abrirDm(id);
    return t;
  });
}

// ------------------------------------------------------------ abrir conversas
/** A conversa com a pessoa aparece em "Conversas" (mesmo sem mensagem nenhuma ainda). */
function garantirDm(pessoa) {
  if (eu.dms[pessoa] || pessoa.startsWith('g:')) return; // grupo só existe pelo convite (saiu dele: não volta vazio)
  const p = st.presenca.get(pessoa) || eu.conhecidos[pessoa] || {};
  eu.dms[pessoa] = { nome: p.nome || eu.amizade?.nomes[pessoa] || 'Sem nome', cor: corValida(p.cor), ts: Date.now(), previa: '', nl: 0, pend: false };
  salvarEmBreve();
}

// ------------------------------------------------------------ registro das chamadas privadas na conversa
async function iniciarRegistroChamada(pessoa) {
  if (st.chamadaReg) return;
  const reg = st.chamadaReg = { pessoa, id: 'ch-' + crypto.randomUUID().slice(0, 12) };
  garantirDm(pessoa);
  const c = await carregarConv(convDm(pessoa));
  const agora = Date.now();
  const m = { id: reg.id, de: '', nome: '', cor: '#888888', ts: agora, txt: '', cham: { ini: agora } };
  c.msgs.push(m);
  if (st.chamadaReg !== reg) m.cham.fim = agora; // a chamada acabou enquanto a conversa carregava
  // a cada 30 s anota até quando foi: se o app fechar no meio, a duração não se perde
  else reg.t = setInterval(() => { m.cham.ate = Date.now(); gravarConv(c); }, 30000);
  Object.assign(eu.dms[pessoa], { ts: agora, previa: 'Chamada' });
  salvarEmBreve(); gravarConv(c); renderConversas();
}
function fecharRegistroChamada() {
  const r = st.chamadaReg;
  st.chamadaReg = null;
  clearInterval(r?.t);
  const c = r && convs.get(convDm(r.pessoa));
  const m = c?.msgs.find((x) => x.id === r.id);
  if (!m) return;
  m.cham.fim = Date.now();
  if (eu.dms[r.pessoa]) eu.dms[r.pessoa].previa = 'Chamada · ' + duracao(m.cham.fim - m.cham.ini);
  salvarEmBreve(); gravarConv(c); renderConversas();
}
/** Chamada que não aconteceu: perdida (te ligaram), não atendida ou recusada. Fica só neste PC. */
async function registrarChamadaAvulsa(pessoa, tipo) {
  garantirDm(pessoa);
  const c = await carregarConv(convDm(pessoa));
  const agora = Date.now();
  c.msgs.push({ id: 'ch-' + crypto.randomUUID().slice(0, 12), de: '', nome: '', cor: '#888888', ts: agora, txt: '', cham: { ini: agora, tipo } });
  Object.assign(eu.dms[pessoa], { ts: agora, previa: { perdida: 'Chamada perdida', 'nao-atendida': 'Não atendeu', recusada: 'Chamada recusada' }[tipo] });
  if (tipo === 'perdida' && !(convVisivel() === convDm(pessoa) && janelaAtiva())) eu.dms[pessoa].nl = (eu.dms[pessoa].nl || 0) + 1;
  salvarEmBreve(); gravarConv(c); renderConversas();
}
function desenharChamada(m, conv) {
  const { ini, tipo } = m.cham;
  const fim = m.cham.fim || (st.chamadaReg?.id !== m.id && m.cham.ate) || null; // (sem fim: até onde foi anotado)
  const agora = !fim && !tipo && st.chamadaReg?.id === m.id;
  const d = el('div', 'msg-chamada ' + (tipo === 'perdida' ? 'perdida' : agora ? 'agora' : 'fim'));
  d.dataset.id = m.id;
  const ic = el('span', 'ic'); ic.append(icone(tipo ? 'telefoneX' : 'telefone'));
  const quem = st.presenca.get(conv?.slice(2))?.nome || eu.dms[conv?.slice(2)]?.nome || 'A pessoa';
  const txt = el('span');
  if (tipo === 'perdida') txt.append(`Chamada perdida às ${hora(ini)}`);
  else if (tipo === 'nao-atendida') txt.append(`${quem} não atendeu · ${hora(ini)}`);
  else if (tipo === 'recusada') txt.append(`Chamada recusada às ${hora(ini)}`);
  else if (fim) txt.append(`Chamada às ${hora(ini)} · `, el('b', '', `durou ${duracao(fim - ini)}`));
  else txt.append(agora ? `Chamada em andamento · desde ${hora(ini)}` : `Chamada às ${hora(ini)}`);
  d.append(ic, txt);
  return d;
}

async function abrirDm(pessoa) {
  if (pessoa === eu.id) return;
  if (pessoa.startsWith('g:') && !eu.dms[pessoa]) { aviso('Você não está mais nesse grupo.'); return; }
  if (st.privada && convDaSala() === convDm(pessoa)) {
    st.dm = null; st.verSala = null; st.meioFechado = false;
    if (!eu.conversaAberta) { eu.conversaAberta = true; salvarEmBreve(); }
    render(); return;
  }
  st.dm = pessoa;
  st.meioFechado = false; // abrir uma conversa mostra o meio
  garantirDm(pessoa);
  fecharCartaoPerfil?.();
  render();
  await carregarConv(convDm(pessoa));
  renderConversas();
  if (janelaAtiva() && convVisivel() === convDm(pessoa)) marcarVistas(convDm(pessoa)); // (trocou de conversa enquanto carregava: não marca a outra como vista)
  setTimeout(() => $('conversa-dm').querySelector('textarea')?.focus(), 50);
}
function fecharDm() { st.dm = null; st.verSala = null; render(); }

/** Abre a conversa de uma sala no meio, sem entrar na voz. */
async function abrirChatSala(s) {
  if (st.sala === s.id && !st.privada) {
    st.dm = null; st.verSala = null;
    if (!eu.conversaAberta) { eu.conversaAberta = true; salvarEmBreve(); }
  } else { st.verSala = { id: s.id, nome: s.nome }; st.dm = null; }
  st.meioFechado = false;
  render();
  await carregarConv(convSala(s.id));
  pedirHistorico(s.id);
  renderConversas();
  if (janelaAtiva() && convVisivel() === convSala(s.id)) marcarVistas(convSala(s.id));
  setTimeout(() => $('conversa-dm').querySelector('textarea')?.focus(), 50);
}
const nomeSala = (id) => salasVisiveis().find((s) => s.id === id)?.nome || (st.verSala?.id === id ? st.verSala.nome : id === st.sala ? st.salaNome : id);

/** Atualiza o que está na tela: os dois painéis, a lista de conversas e os contadores. */
function renderConversas() {
  renderListaConversas();
  renderSalas(); // contadores do botão de conversa de cada sala
  atualizarAvisos();
  if (typeof renderDocaServidor === 'function') renderDocaServidor(); // avisos do servidor na doca (tem chave: só redesenha se mudou)
  const sala = convDaSala();
  if (sala) desenharPainel($('conversa-sala'), sala);
  if (st.dm) {
    desenharPainel($('conversa-dm'), convDm(st.dm));
    renderCabDm();
  } else if (st.verSala) {
    desenharPainel($('conversa-dm'), convSala(st.verSala.id));
    renderCabSala();
  }
  const nl = !sala ? 0 : sala.startsWith('p:') ? eu.dms[sala.slice(2)]?.nl || 0 : st.naoLidasSala?.get(sala) || 0;
  const b = $('btn-conversa');
  // canal do servidor: o meio é o chat e a live, sempre (as pílulas de quem está na sala saíram: a coluna da esquerda
  // já mostra). O botão de abrir e fechar o chat fica só na chamada privada.
  const aberta = !!eu.conversaAberta || !st.privada;
  const chaveB = `${aberta}${nl}`;
  if (b._chave !== chaveB) {
    b._chave = chaveB;
    b.replaceChildren(icone('balao'));
    { const c = contador('cv-priv', nl && !aberta ? nl : 0, 'naolidas', String(nl)); if (c) b.append(c); }
    b.classList.toggle('ligada', aberta);
  }
  // com o chat aberto, a sala é só o chat; live ou câmera aparecem em cima dele (o CSS mostra a parte de cima quando
  // #telas tem algo). Chamada privada com o chat fechado: as pessoas.
  const pessoas = !aberta;
  $('sala-corpo').classList.toggle('sem-pessoas', !pessoas);
  $('sala-corpo').classList.add('chat-baixo'); // chat sempre embaixo da live (a opção de virar saiu junto com Pessoas)
  $('sala-corpo').classList.toggle('sem-conversa', !aberta || !sala);
  b.classList.toggle('oculto', !sala || !st.privada); // chamada privada: a conversa com a pessoa (antes de ela atender, nada)
  if (eu.colunas.salas) renderTrilhoSalas();
}
function renderCabSala() {
  const s = salasVisiveis().find((x) => x.id === st.verSala.id) || { id: st.verSala.id, nome: st.verSala.nome, membros: [] };
  const chave = JSON.stringify(['s', s.id, s.nome, st.canaisFora.has(s.id)]);
  if ($('dm-av')._chave === chave) return;
  $('dm-av')._chave = chave;
  // canal: só o nome (quem está na voz já aparece na lista de salas)
  $('dm-av').className = 'av-wrap oculto';
  $('dm-av').replaceChildren();
  $('dm-nome').textContent = s.nome;
  $('dm-sub').textContent = '';
  $('btn-dm-chamar').textContent = 'Entrar';
  $('btn-dm-chamar').disabled = false;
  $('btn-dm-chamar').classList.toggle('oculto', st.canaisFora.has(s.id));
}
function renderCabDm() {
  $('btn-dm-chamar').replaceChildren(icone('telefone'), 'Chamar');
  const id = st.dm;
  $('btn-dm-chamar').classList.toggle('oculto', id.startsWith('g:'));
  if (id.startsWith('g:')) {
    const g = eu.dms[id] || { nome: 'Grupo', membros: [] };
    const nomes = g.membros.map((x) => (x === eu.id ? (eu.idioma === 'en' ? 'You' : 'Você') : st.presenca.get(x)?.nome || eu.conhecidos[x]?.nome || 'Sem nome'));
    const chave = JSON.stringify([id, g.nome, nomes, g.membros.map((x) => !!st.presenca.get(x))]);
    if ($('dm-av')._chave === chave) return;
    $('dm-av')._chave = chave;
    $('dm-av').className = 'av-wrap';
    $('dm-av').replaceChildren(avatarGrupo(g, 'g'));
    $('dm-nome').textContent = g.nome;
    const on = g.membros.filter((x) => x !== eu.id && st.presenca.get(x)).length;
    $('dm-sub').textContent = nomes.join(', ') + (on ? ` · ${on} online` : '');
    return;
  }
  const p = st.presenca.get(id);
  const d = eu.dms[id] || {};
  const info = p || { id, nome: d.nome, cor: d.cor, fotoId: eu.conhecidos[id]?.fotoId };
  const chave = JSON.stringify([id, info.nome, info.cor, info.fotoId, !!fotoDe(info), p?.status, p ? lugar(p) : eu.conhecidos[id]?.visto]);
  if ($('dm-av')._chave === chave) return;
  $('dm-av')._chave = chave;
  const av = avatar(info, 'g');
  $('dm-av').className = 'av-wrap' + (p ? '' : ' off-av');
  $('dm-av').replaceChildren(av, ...(p ? [pontoStatus(p.status)] : []));
  $('dm-nome').textContent = info.nome || 'Sem nome';
  const visto = eu.conhecidos[id]?.visto;
  $('dm-sub').textContent = p ? ondeEsta(p) : visto ? offlineDesde(visto) : 'Offline';
  $('btn-dm-chamar').disabled = !p?.porta || (st.sala && p.sala === st.sala);
}

// ------------------------------------------------------------ desenhar uma conversa
/** Conta digitada no campo ("75,2 x 5") -> "376"; texto que não é conta -> null. Parser próprio, sem eval. */
function contaDoTexto(t) {
  t = t.trim();
  if (t.length > 80 || !/^[\d\s.,+\-*/x×÷^%()]+$/i.test(t) || !/\d\s*[-+*/x×÷^]\s*[\d(-]/i.test(t)) return null;
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(t) || /^[\d\s-]+$/.test(t) && !/\s-\s/.test(t)) return null; // data, telefone
  const tk = t.replace(/[x×]/gi, '*').replace(/÷/g, '/').match(/\d[\d.,]*|[-+*/^%()]/g) || [];
  let i = 0;
  const num = (x) => { if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.'); return Number(x); };
  const prim = () => {
    const x = tk[i++];
    if (x === '-') return -prim();
    if (x === '(') { const v = soma(); if (tk[i++] !== ')') throw 0; return v; }
    if (x == null || !/^\d/.test(x)) throw 0;
    let v = num(x); if (tk[i] === '%') { i++; v /= 100; }
    return v;
  };
  const pot = () => { const b = prim(); if (tk[i] === '^') { i++; return b ** pot(); } return b; };
  const mult = () => { let v = pot(); while (tk[i] === '*' || tk[i] === '/') v = tk[i++] === '*' ? v * pot() : v / pot(); return v; };
  const soma = () => { let v = mult(); while (tk[i] === '+' || tk[i] === '-') v = tk[i++] === '+' ? v + mult() : v - mult(); return v; };
  try { const v = soma(); if (i !== tk.length || !Number.isFinite(v)) return null; return Number(v.toPrecision(12)).toLocaleString('pt-BR', { maximumFractionDigits: 10 }); } catch { return null; }
}
function montarPainel(box) {
  if (box._montado) return;
  box._montado = true;
  const msgs = el('div', 'msgs');
  msgs.setAttribute('role', 'log');
  const dig = el('div', 'digitando');
  const esc = el('div', 'escrever');
  const anexar = botaoIcone('clipe', 'Anexar arquivo');
  const emoji = botaoIcone('emoji', 'Emojis');
  const gif = el('button', 'gota sem-borda btn-gif'); gif.type = 'button'; gif.title = 'GIF'; gif.setAttribute('aria-label', 'GIF'); gif.append(el('span', 'gif-selo', 'GIF'));
  const fig = botaoIcone('figurinha', 'Figurinhas');
  const tocar = botaoIcone('musica', 'Tocar na sala'); tocar.classList.add('btn-tocador', 'oculto'); tocar._conv = () => box._conv;
  const campo = el('textarea'); campo.rows = 1; campo.maxLength = MAX_TEXTO; campo.setAttribute('aria-label', 'Mensagem');
  const audio = botaoIcone('mic', 'Gravar áudio');
  const enviar = botaoIcone('enviar', 'Enviar');
  const arq = el('input'); arq.type = 'file'; arq.multiple = true; arq.hidden = true;
  const conta = el('span', 'conta-res oculto'); conta.setAttribute('aria-live', 'polite');
  esc.append(anexar, emoji, gif, fig, tocar, campo, conta, audio, enviar, arq);
  const grava = el('div', 'gravando oculto');
  const respBarra = el('div', 'resp-barra oculto');
  const pendBarra = el('div', 'anexos-pend oculto');
  const fixadas = el('button', 'fixadas-barra oculto'); fixadas.type = 'button';
  // longe do fim: botão para voltar à mensagem mais recente
  const descer = el('button', 'ir-ao-fim sumida'); descer.type = 'button'; descer.title = 'Mensagens recentes'; descer.setAttribute('aria-label', descer.title);
  descer.append(icone('setaBaixo'), el('span', 'novas'));
  box._descer = descer;
  descer.onclick = () => msgs.scrollTo({ top: msgs.scrollHeight, behavior: 'smooth' });
  box.append(fixadas, msgs, descer, dig, respBarra, pendBarra, esc, grava);
  // chegou no topo: carrega mais 200 antigas sem pular a posição
  // imagem ou vídeo que termina de carregar depois empurra a conversa: quem estava no fim continua no fim
  msgs.addEventListener('load', () => { if (box._colar) msgs.scrollTop = msgs.scrollHeight; }, true);
  msgs.addEventListener('scroll', () => {
    box._colar = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 60;
    if (box._colar) contarNovas(box, 0);
    // de volta ao fim depois de ler as antigas: a lista volta a ter só o fim (antes crescia de 200 em 200 e não diminuía)
    clearTimeout(box._tEncolher);
    if (box._colar && box._limite > LIMITE_INICIAL) box._tEncolher = setTimeout(() => { if (box._colar && box._limite > LIMITE_INICIAL) { box._limite = LIMITE_INICIAL; desenharPainel(box, box._conv); } }, 1500);
    descer.classList.toggle('sumida', !box._novas && msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 400);
    const c = convs.get(box._conv);
    if (msgs.scrollTop > 40 || !c) return;
    if (c.msgs.length <= box._limite) { if (c.arq > c.arqLidos && !c.lendoArq) carregarHistorico(c).then((ok) => { if (ok) { const alt = msgs.scrollHeight; box._limite += 200; desenharPainel(box, box._conv); msgs.scrollTop += msgs.scrollHeight - alt; } }); return; }
    const alt = msgs.scrollHeight;
    box._limite += 200;
    desenharPainel(box, box._conv);
    msgs.scrollTop += msgs.scrollHeight - alt;
  }, { passive: true });
  Object.assign(box, { _msgs: msgs, _dig: dig, _campo: campo, _grava: grava, _esc: esc, _respBarra: respBarra, _fixadas: fixadas, _pendBarra: pendBarra, _pend: [] });

  const id = () => box._conv;
  const mandar = async () => {
    const t = campo.value; campo.value = ''; ajustarAltura(); conta.classList.add('oculto');
    const resp = box._resp; box._resp = null; renderResposta(box);
    const pend = box._pend.map((p) => p.f); limparPendentes(box);
    const conv = id();
    guardarRascunho(conv, '');
    // duas ou mais fotos: uma galeria (a legenda vai na primeira, que abre a grade); senão o texto vai no último arquivo
    const fotos = pend.filter((f) => f.type.startsWith('image/')), gal = fotos.length > 1 ? Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : null;
    const ordem = gal ? [...fotos, ...pend.filter((f) => !fotos.includes(f))] : pend;
    let legendaFoi = !pend.length;
    for (let i = 0; i < ordem.length; i++) {
      const naGal = gal && i < fotos.length, legenda = gal ? i === 0 : i === ordem.length - 1;
      const ok = await mandarArquivo(conv, ordem[i], null, { ...(legenda ? { txt: t, resp } : {}), ...(naGal ? { gal } : {}) });
      if (legenda && ok) legendaFoi = true;
    }
    // sem arquivo, ou o arquivo que levava o texto não foi (grande demais, erro): o texto vai sozinho em vez de sumir
    if (!legendaFoi && t.trim()) enviarMsg(conv, t, null, resp ? { resp } : {});
    else if (!pend.length) enviarMsg(conv, t, null, resp ? { resp } : {});
  };
  atalhosMarca(campo);
  // ↑ com o campo vazio: edita a sua última mensagem
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' || campo.value || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || box._pend.length) return;
    const c = convs.get(id());
    const m = c?.msgs.findLast((x) => !x.cham && !x.cut && !x.apagada && x.de === eu.id && x.txt && !x.enq && !x.ev);
    const d = m && [...box._msgs.querySelectorAll('.msg[data-id]')].find((x) => x.dataset.id === m.id);
    if (!d) return;
    e.preventDefault();
    d.scrollIntoView({ block: 'nearest', behavior: UI.semMovimento() ? 'auto' : 'smooth' });
    editarNaTela(d, id(), m);
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (box._pend.length) { e.stopPropagation(); limparPendentes(box); }
    else if (box._resp) { e.stopPropagation(); box._resp = null; renderResposta(box); }
  });
  fixadas.onclick = () => {
    const c = convs.get(id());
    const lista = (c?.msgs || []).filter((x) => x.fix && !x.apagada).sort((a, b) => b.fix - a.fix);
    UI.abrirMenu({ ancora: fixadas }, [{ rotulo: 'Fixadas' }, ...lista.map((x) => ({
      texto: `${x.de === eu.id ? eu.nome : st.presenca.get(x.de)?.nome || x.nome}: ${x.txt || x.anexo?.original || ''}`.slice(0, 70),
      acao: () => irParaMsg(box, x.id),
    }))]);
  };
  const ajustarAltura = () => { campo.style.height = 'auto'; campo.style.height = Math.min(140, campo.scrollHeight) + 'px'; };
  ligarMencoes(campo, box, () => id());
  ligarEmojiRapido(campo, box, () => id());
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.defaultPrevented) { e.preventDefault(); mandar(); } });
  const mostrarConta = () => {
    const v = contaDoTexto(campo.value);
    conta.classList.toggle('oculto', v == null);
    if (v == null) return;
    conta.textContent = '= ' + v;
    conta.style.right = (esc.clientWidth - campo.offsetLeft - campo.offsetWidth + 12) + 'px';
    conta.style.top = (campo.offsetTop + campo.offsetHeight / 2) + 'px';
  };
  campo.addEventListener('input', (e) => {
    ajustarAltura(); mostrarConta();
    if (campo.value && e.isTrusted) avisarDigitando(id()); // carregar um rascunho não é digitar
    guardarRascunhoEmBreve(id(), campo.value);
    // estalinho bem baixo de máquina de escrever ao digitar; ao apagar, um ainda mais leve
    if (e.inputType?.startsWith('insert')) som('tecla');
    else if (e.inputType?.startsWith('delete')) som('apagar');
  });
  campo.addEventListener('paste', (e) => {
    const arquivos = [...(e.clipboardData?.files || [])];
    if (arquivos.length) { e.preventDefault(); adicionarPendentes(box, arquivos); return; }
    // texto maior que o limite: vai como arquivo, em vez de ser cortado sem aviso
    const t = e.clipboardData?.getData('text/plain') || '';
    if (t.length > 200 && campo.value.length - (campo.selectionEnd - campo.selectionStart) + t.length > MAX_TEXTO) {
      e.preventDefault();
      adicionarPendentes(box, [new File([t], nomeComData('Mensagem', 'txt'), { type: 'text/plain' })]);
      aviso('Texto longo vai como arquivo.');
    }
  });
  enviar.onclick = mandar;
  enviar.oncontextmenu = (e) => {
    e.preventDefault();
    if (box._pend.length) return aviso('Só texto pode ser agendado.');
    menuEnviarDepois(enviar, id(), campo, () => { campo.value = ''; ajustarAltura(); conta.classList.add('oculto'); guardarRascunho(id(), ''); });
  };
  enviar.removeAttribute('title'); enviar.dataset.dica = 'Enviar|Botão direito: enviar mais tarde';
  box._enviar = enviar;
  anexar.onclick = () => menuClipe(anexar, arq, id());
  // pelo clipe também passa pela faixa de confirmação (com legenda), como colar e arrastar; documento vai direto
  arq.onchange = () => { if (arq._doc) for (const f of arq.files) mandarArquivo(id(), f, null, { doc: true }); else adicionarPendentes(box, [...arq.files]); arq.value = ''; };
  emoji.onclick = () => abrirEmojis(emoji, campo, { srv: srvDaConv(id()) });
  gif.onclick = () => abrirGifs(gif, id);
  fig.onclick = () => abrirFigurinhas(fig, id);
  tocar.onclick = () => abrirTocador(tocar);
  audio.onclick = () => gravarAudio(box);
  box.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); box.classList.add('soltar'); } });
  box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) box.classList.remove('soltar'); });
  box.addEventListener('drop', (e) => { box.classList.remove('soltar'); if (e.dataTransfer?.files.length) { e.preventDefault(); adicionarPendentes(box, [...e.dataTransfer.files]); } });
}
/** Menu do clipe: documento, fotos e vídeos, câmera e áudio (cada um com o seu filtro de arquivo). */
function menuClipe(ancora, arq, conversaId) {
  const escolher = (accept, doc = false) => { arq.accept = accept; arq._doc = doc; arq.click(); };
  const ic = (nome, cor) => { const s = el('span', 'anexo-ic ' + cor); s.append(icone(nome)); return s; };
  UI.abrirMenu({ ancora }, [
    { texto: 'Documento', icone: ic('arquivo', 'roxo'), acao: () => escolher('', true) },
    { texto: 'Fotos e vídeos', icone: ic('imagem', 'azul'), acao: () => escolher('image/*,video/*') },
    { texto: 'Câmera', icone: ic('fotoCam', 'rosa'), acao: () => fotoDaCamera(conversaId) },
    { texto: 'Áudio', icone: ic('musica', 'laranja'), acao: () => escolher('audio/*') },
    '-',
    { texto: 'Enquete', icone: ic('enquete', 'verde'), acao: () => criarEnquete(conversaId) },
    { texto: 'Evento', icone: ic('calendario', 'vermelho'), acao: () => criarEvento(conversaId) },
  ]);
}

// ------------------------------------------------------------ enquete e evento
/** Votos e presença vão como "reações" escondidas (§0, §1... e §vou, §talvez, §nao): já sincronizam entre os PCs.
 *  Um voto por pessoa: votar numa opção tira das outras; clicar de novo na sua tira o voto. */
function escolherUnico(id, m, chave, todas) {
  for (const k of todas) if (k !== chave && (m.reac?.[k] || []).includes(eu.id)) reagir(id, m, k);
  reagir(id, m, chave);
}
const votosDe = (m, k) => m.reac?.[k] || [];
function desenharEnquete(id, m) {
  const box = el('div', 'enquete');
  box.append(el('div', 'perg', m.enq.perg));
  const chaves = m.enq.ops.map((_, i) => '§' + i);
  const total = new Set(chaves.flatMap((k) => votosDe(m, k))).size;
  const nomeDe = (x) => (x === eu.id ? 'Você' : st.presenca.get(x)?.nome || eu.conhecidos[x]?.nome || '?');
  m.enq.ops.forEach((o, i) => {
    const v = votosDe(m, chaves[i]);
    const minha = v.includes(eu.id);
    const b = el('button', 'opc' + (minha ? ' minha' : '')); b.type = 'button';
    const barra = el('span', 'barra'); barra.style.width = (total ? Math.round((v.length / total) * 100) : 0) + '%';
    const nome = el('span', 'nome'); if (minha) nome.append(icone('check')); nome.append(o);
    b.append(barra, nome, el('span', 'n', String(v.length)));
    if (v.length) b.title = v.map(nomeDe).join(', ');
    b.onclick = () => escolherUnico(id, m, chaves[i], chaves);
    box.append(b);
  });
  box.append(el('div', 'rod', total ? `${total} ${total === 1 ? 'voto' : 'votos'}` : 'Clique para votar'));
  return box;
}
const PRESENCA = [['§vou', 'Vou'], ['§talvez', 'Talvez'], ['§nao', 'Não vou']];
function quandoEvento(ts) {
  const d = new Date(ts);
  return d.toLocaleDateString(local(), { weekday: 'long', day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' });
}
function desenharEvento(id, m) {
  const box = el('div', 'evento');
  const d = new Date(m.ev.quando);
  const topo = el('div', 'ev-topo');
  const data = el('div', 'data');
  data.append(el('b', '', d.toLocaleDateString(local(), { weekday: 'short' }).replace('.', '').toUpperCase()), el('span', '', String(d.getDate())));
  const txt = el('div', 'txt');
  const sala = m.ev.sala ? salasVisiveis().find((s) => s.id === m.ev.sala)?.nome : '';
  txt.append(el('b', '', m.ev.titulo), el('small', '', quandoEvento(m.ev.quando) + (sala ? ' · ' + sala : '')));
  topo.append(data, txt);
  box.append(topo);
  const vao = votosDe(m, '§vou'), talvez = votosDe(m, '§talvez');
  if (vao.length || talvez.length) {
    const q = el('div', 'ev-quem');
    const pilha = el('span', 'pilha');
    for (const x of vao.slice(0, 6)) pilha.append(avatar(x === eu.id ? { ...eu, eu: true } : st.presenca.get(x) || { id: x, ...(eu.conhecidos[x] || {}), nome: eu.conhecidos[x]?.nome || '?' }, 'mini'));
    q.append(pilha, [vao.length && `${vao.length} ${vao.length === 1 ? 'vai' : 'vão'}`, talvez.length && `${talvez.length} talvez`].filter(Boolean).join(' · '));
    box.append(q);
  }
  const passou = Date.now() > m.ev.quando + 3 * 3600000;
  const acoes = el('div', 'ev-acoes');
  for (const [k, rot] of PRESENCA) {
    const b = el('button', votosDe(m, k).includes(eu.id) ? 'sel' : '', rot); b.type = 'button';
    b.disabled = passou;
    b.onclick = () => escolherUnico(id, m, k, PRESENCA.map(([x]) => x));
    acoes.append(b);
  }
  box.append(acoes);
  return box;
}
/** Janelinha simples com campos (enquete e evento). */
function dialogoSimples(titulo, montar, botao) {
  return new Promise((resolve) => {
    const d = el('dialog', 'dlg-pequeno');
    const f = el('form', 'dlg'); f.method = 'dialog';
    const fechar = el('button', 'fechar'); fechar.value = 'cancelar'; fechar.title = 'Fechar'; fechar.setAttribute('aria-label', 'Fechar');
    fechar.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>';
    const corpo = el('div', 'dlg-campos');
    const ler = montar(corpo);
    const acoes = el('div', 'acoes');
    const c = el('button', 'btn', 'Cancelar'); c.value = 'cancelar';
    const ok = el('button', 'btn primario', botao); ok.value = 'ok';
    acoes.append(c, ok);
    f.append(el('h2', '', titulo), fechar, corpo, acoes);
    d.append(f);
    document.body.append(d);
    d.addEventListener('close', () => { const v = d.returnValue === 'ok' ? ler() : null; setTimeout(() => d.remove(), 300); resolve(v); });
    d.showModal();
    corpo.querySelector('input')?.focus();
  });
}
async function criarEnquete(id) {
  const v = await dialogoSimples('Enquete', (corpo) => {
    const perg = el('input'); perg.placeholder = 'Pergunta'; perg.maxLength = 200;
    const lista = el('div', 'ops-enquete');
    const nova = () => {
      if (lista.children.length >= 8) return;
      const i = el('input'); i.placeholder = 'Opção ' + (lista.children.length + 1); i.maxLength = 80;
      // escreveu na última: aparece mais uma
      i.oninput = () => { if (i === lista.lastElementChild && i.value) nova(); };
      lista.append(i);
    };
    nova(); nova();
    corpo.append(perg, lista);
    return () => ({ perg: perg.value.trim(), ops: [...lista.children].map((i) => i.value.trim()).filter(Boolean) });
  }, 'Enviar');
  if (!v) return;
  if (v.ops.length < 2) { aviso('Escreva pelo menos duas opções.', true); return; }
  const perg = v.perg || 'Enquete';
  enviarMsg(id, `Enquete: ${perg} · Atualize o RVC! para votar.`, null, { enq: { perg, ops: v.ops } }); // o texto é só para versão antiga
}
async function criarEvento(id) {
  const amanha = new Date(Date.now() + 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  const v = await dialogoSimples('Evento', (corpo) => {
    const tit = el('input'); tit.placeholder = 'Nome do evento'; tit.maxLength = 100;
    const linha = el('div', 'campo-duplo');
    const dia = el('input'); dia.type = 'date'; dia.value = `${amanha.getFullYear()}-${pad(amanha.getMonth() + 1)}-${pad(amanha.getDate())}`;
    const hora = el('input'); hora.type = 'time'; hora.value = '21:00';
    linha.append(dia, hora);
    corpo.append(tit, linha);
    return () => ({ titulo: tit.value.trim(), quando: new Date(`${dia.value}T${hora.value || '21:00'}`).getTime() });
  }, 'Enviar');
  if (!v) return;
  if (!v.titulo || !Number.isFinite(v.quando)) { aviso('Falta o nome ou a data.', true); return; }
  const ev = { titulo: v.titulo, quando: v.quando };
  if (id.startsWith('s:')) ev.sala = id.slice(2);
  enviarMsg(id, `Evento: ${ev.titulo}, ${quandoEvento(ev.quando)} · Atualize o RVC! para confirmar presença.`, null, { ev }); // o texto é só para versão antiga
}
/** Eventos que eu marquei "Vou": aviso no canto 15 min antes. Chamado a cada minuto. */
// guardados no perfil: o canal não precisa estar aberto e reabrir o app não avisa de novo
function lembrarEventos() {
  const agora = Date.now(), vale = (e) => e && typeof e.id === 'string' && typeof e.conv === 'string' && Number.isFinite(e.quando) && e.quando > agora - 3 * 3600e3;
  const antes = Array.isArray(eu.eventosVou) ? eu.eventosVou : [];
  const porId = new Map(antes.filter(vale).map((e) => [e.id, e]));
  let mudou = porId.size !== antes.length;
  for (const c of convs.values()) {
    if (!c.carregada) continue;
    for (const m of c.msgs) {
      if (!m.ev) continue;
      const vou = !m.apagada && votosDe(m, '§vou').includes(eu.id) && m.ev.quando > agora - 3 * 3600e3, e = porId.get(m.id);
      if (vou && !e) { porId.set(m.id, { conv: c.id, id: m.id, quando: m.ev.quando, titulo: String(m.ev.titulo).slice(0, 100), av: false }); mudou = true; }
      else if (!vou && e) { porId.delete(m.id); mudou = true; }
      else if (e && e.quando !== m.ev.quando) { e.quando = m.ev.quando; e.av = false; mudou = true; }
    }
  }
  for (const e of porId.values()) {
    const falta = e.quando - agora;
    if (e.av || falta <= 0 || falta > 15 * 60000) continue;
    e.av = true; mudou = true;
    som('chegou');
    avisoCanto({ pessoa: { nome: e.titulo || 'Evento', cor: '#e5484d' }, titulo: 'Evento', texto: `Começa em ${Math.max(1, Math.round(falta / 60000))} min`, alvo: e.conv });
  }
  if (mudou) { eu.eventosVou = [...porId.values()].slice(-50); salvarEmBreve(); }
}
/** Evento da sala que começa na próxima hora (ou começou há pouco): para a faixa no topo da sala. */
function eventoDaSala(sala) {
  const c = convs.get(convSala(sala));
  if (!c?.carregada) return null;
  const agora = Date.now();
  return c.msgs.filter((m) => m.ev && !m.apagada && m.ev.quando - agora < 3600000 && agora - m.ev.quando < 30 * 60000).sort((a, b) => a.ev.quando - b.ev.quando)[0] || null;
}

/** Câmera: prévia ao vivo e "Tirar foto", que manda a foto na conversa. */
async function fotoDaCamera(conversaId) {
  let stream;
  try { stream = await abrirCameraBruta(); } catch {
    const clipe = [...document.querySelectorAll('.escrever [aria-label="Anexar arquivo"]')].find((b) => b.offsetParent);
    if (clipe) UI.dicaRapida(clipe, 'Nenhuma câmera encontrada', 3200); else aviso('Nenhuma câmera encontrada.', true);
    return;
  }
  const d = el('dialog', 'dlg-camera');
  const f = el('form', 'dlg'); f.method = 'dialog';
  const v = el('video'); v.muted = true; v.autoplay = true; v.playsInline = true; v.srcObject = stream;
  const acoes = el('div', 'acoes');
  const cancelar = el('button', 'btn', 'Cancelar'); cancelar.value = 'cancelar';
  const tirar = el('button', 'btn primario', 'Tirar foto'); tirar.value = 'ok';
  acoes.append(cancelar, tirar);
  f.append(el('h2', '', 'Câmera'), v, acoes);
  d.append(f);
  document.body.append(d);
  d.onclose = () => {
    if (d.returnValue === 'ok' && v.videoWidth) {
      const c = document.createElement('canvas');
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      c.toBlob((b) => { if (b) mandarArquivo(conversaId, new File([b], 'foto.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.9);
    }
    for (const tr of stream.getTracks()) tr.stop();
    d.remove();
  };
  d.showModal();
}

/** @ no campo de mensagem: lista de nomes para completar (setas e Enter/Tab escolhem, Esc fecha). */
function ligarMencoes(campo, box, conv) {
  const lista = el('div', 'mencoes oculto');
  lista.setAttribute('role', 'listbox');
  box.append(lista);
  let opcoes = [], sel = 0, inicio = -1;
  const sem = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const fechar = () => { lista.classList.add('oculto'); opcoes = []; inicio = -1; };
  const desenhar = () => {
    lista.replaceChildren(...opcoes.map((p, i) => {
      const b = el('button', 'mencao-op' + (i === sel ? ' sel' : '')); b.type = 'button';
      b.append(avatar(p, 'mini'), el('span', '', p.nome));
      if (tagDe(p.id)) b.append(el('small', 'mencao-tag', '@' + tagDe(p.id)));
      b.onmousedown = (e) => { e.preventDefault(); escolher(i); };
      return b;
    }));
    lista.classList.toggle('oculto', !opcoes.length);
  };
  const escolher = (i) => {
    const p = opcoes[i]; if (!p || inicio < 0) return;
    const fim = campo.selectionStart;
    campo.setRangeText('@' + (tagDe(p.id) || p.nome) + ' ', inicio, fim, 'end'); // a tag não muda nem se repete
    fechar();
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  };
  campo.addEventListener('input', () => {
    const antes = campo.value.slice(0, campo.selectionStart);
    const m = antes.match(/(^|\s)@([^\s@]{0,32})$/u);
    if (!m) { fechar(); return; }
    inicio = antes.length - m[2].length - 1;
    const q = sem(m[2]);
    const id = conv();
    const gente = id?.startsWith('g:') ? outrosDoGrupo(id).map((x) => st.presenca.get(x) || { id: x, ...eu.conhecidos[x] })
      : id?.startsWith('p:') ? [st.presenca.get(id.slice(2)) || { id: id.slice(2), ...eu.conhecidos[id.slice(2)] }]
      : [...st.presenca.values(), ...Object.entries(eu.conhecidos).filter(([k]) => !st.presenca.has(k)).map(([k, v]) => ({ id: k, ...v }))];
    // quem escreveu por último nesta conversa vem primeiro, depois quem está online
    const ult = new Map(), msgs = convs.get(id)?.msgs || [];
    for (let i = msgs.length - 1, n = 0; i >= 0 && n < 300; i--, n++) if (!ult.has(msgs[i].de)) ult.set(msgs[i].de, ult.size);
    const ordem = (p) => (ult.has(p.id) ? ult.get(p.id) : 1e3) + (st.presenca.has(p.id) ? 0 : 1e4);
    opcoes = gente.filter((p) => p?.nome && p.id !== eu.id && (sem(p.nome).startsWith(q) || sem(p.nome).includes(' ' + q) || (tagDe(p.id) || '').startsWith(q)))
      .sort((a, b) => ordem(a) - ordem(b)).slice(0, 6);
    sel = 0; desenhar();
  });
  campo.addEventListener('keydown', (e) => {
    if (lista.classList.contains('oculto')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opcoes.length) % opcoes.length; desenhar(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); escolher(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
  });
  campo.addEventListener('blur', () => setTimeout(fechar, 120));
}

/** ":nome" no campo: até 8 emojis que batem, escolhidos com Tab/Enter ou clique (como no painel, pelo nome em português). */
function ligarEmojiRapido(campo, box, conv) {
  const lista = el('div', 'mencoes emoji-rapido oculto');
  lista.setAttribute('role', 'listbox');
  box.append(lista);
  let opcoes = [], sel = 0, inicio = -1;
  const fechar = () => { lista.classList.add('oculto'); opcoes = []; inicio = -1; };
  const desenhar = () => {
    lista.replaceChildren(...opcoes.map((e, i) => {
      const b = el('button', 'mencao-op emoji-op' + (i === sel ? ' sel' : '')); b.type = 'button';
      if (e.n) { const v = el('span', 'emoji-op-e'); v.append(imgEmojiSrv(e.n, e.a)); b.append(v, el('span', '', ':' + e.n + ':')); }
      else b.append(el('span', 'emoji-op-e', comTom(e)), el('span', '', EMOJI_NOMES.get(e).split(' ').slice(0, 2).join(' ')));
      b.onmousedown = (ev) => { ev.preventDefault(); escolher(i); };
      return b;
    }));
    lista.classList.toggle('oculto', !opcoes.length);
  };
  const escolher = (i) => {
    const e = opcoes[i]; if (!e || inicio < 0) return;
    campo.setRangeText(e.n ? `:${e.n}: ` : comTom(e), inicio, campo.selectionStart, 'end');
    fechar();
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  };
  campo.addEventListener('input', () => {
    const m = campo.value.slice(0, campo.selectionStart).match(/(^|\s):([\p{L}\p{N}_]{2,24})$/u);
    if (!m) { fechar(); return; }
    inicio = campo.selectionStart - m[2].length - 1;
    const q = semAcento(m[2]);
    const primeiro = [], resto = [];
    for (const [e, nomes] of EMOJI_NOMES) {
      const ps = semAcento(nomes).split(' ');
      if (ps[0].startsWith(q)) primeiro.push(e); else if (ps.some((p) => p.startsWith(q))) resto.push(e);
      if (primeiro.length >= 8) break;
    }
    let srv = [];
    try { const c = conv(); srv = c ? emojisPara(srvDaConv(c)).filter((x) => x.n.startsWith(q)) : []; } catch { /* sem servidor */ }
    opcoes = [...srv, ...primeiro, ...resto].slice(0, 8);
    sel = 0; desenhar();
  });
  campo.addEventListener('keydown', (e) => {
    if (lista.classList.contains('oculto')) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + opcoes.length) % opcoes.length; desenhar(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); escolher(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
  });
  campo.addEventListener('blur', () => setTimeout(fechar, 120));
}

/** Ctrl+B / Ctrl+I / Ctrl+U: negrito, itálico e sublinhado em volta do que está selecionado (no campo e ao editar). */
function atalhosMarca(campo) {
  campo.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const marca = { b: '**', i: '*', u: '__' }[e.key.toLowerCase()];
    if (!marca) return;
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b } = campo, sel = campo.value.slice(a, b);
    // já está marcado: tira
    if (campo.value.slice(a - marca.length, a) === marca && campo.value.slice(b, b + marca.length) === marca) {
      campo.setRangeText(sel, a - marca.length, b + marca.length, 'select');
    } else {
      campo.setRangeText(marca + sel + marca, a, b, 'end');
      if (!sel) campo.selectionStart = campo.selectionEnd = a + marca.length;
      else { campo.selectionStart = a + marca.length; campo.selectionEnd = b + marca.length; }
    }
    campo.dispatchEvent(new Event('input'));
  });
}

function botaoIcone(nome, titulo) {
  const b = el('button', 'gota sem-borda'); b.type = 'button';
  b.append(icone(nome)); b.title = titulo; b.setAttribute('aria-label', titulo);
  return b;
}

const LIMITE_INICIAL = 80;
function desenharPainel(box, id) {
  box.classList.toggle('conv-privada', id.startsWith('p:'));
  montarPainel(box);
  const trocou = box._conv !== id;
  box._conv = id;
  marcarAgendadas();
  // cada conversa guarda o que estava sendo escrito nela
  const campo = box.querySelector('.escrever textarea');
  if (trocou && campo) { if (box._conv0) guardarRascunho(box._conv0, campo.value); campo.value = rascunho(id); campo.dispatchEvent(new Event('input')); }
  if (trocou) { if (box._conv0) st.novasDe?.delete(box._conv0); box._trocouEm = Date.now(); }
  box._conv0 = id;
  // resposta e arquivos colados ficam na conversa em que estavam (antes passavam para a próxima que ainda carregava)
  if (trocou && box._resp) { box._resp = null; renderResposta(box); }
  if (trocou && box._pend.length) limparPendentes(box);
  if (trocou) box._limite = LIMITE_INICIAL; // abrir a conversa desenha só o fim (antes: 200 de uma vez, engasgava)
  // outra conversa: as mensagens chegam deslizando de leve (não na primeira vez que o painel aparece)
  if (trocou && box._jaMostrou) { UI.animar(box._msgs, [{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'none' }], { duration: 260, easing: UI.SUAVE }); box._entrar = true; }
  box._jaMostrou = true;
  box._campo.placeholder = id.startsWith('s:') ? `Mensagem no ${nomeSala(id.slice(2))}` : id.startsWith('g:') ? `Mensagem em ${eu.dms[id]?.nome || 'grupo'}` : `Mensagem para ${st.presenca.get(id.slice(2))?.nome || eu.dms[id.slice(2)]?.nome || 'ela'}`;
  // canal excluído enquanto a pessoa estava nele (ou com o chat aberto)
  const excluido = id.startsWith('s:') && st.canaisFora.has(id.slice(2));
  box.classList.toggle('conv-excluida', excluido);
  if (excluido) {
    if (box._chave !== 'fora') { box._chave = 'fora'; box._msgs.replaceChildren(estadoVazio('lixo', 'Canal excluído', 'vazio-conversa')); }
    return;
  }
  const c = convs.get(id);
  if (!c?.carregada) {
    if (!falhouHaPouco(convs.get(id))) carregarConv(id).then(() => renderConversas());
    // esqueleto enquanto lê do disco (conversa longa demora um instante)
    if (trocou) box._msgs.replaceChildren(...[62, 40, 75, 52].map((w, i) => { const s = el('div', 'msg-esqueleto' + (i % 2 ? ' cont' : '')); s.style.setProperty('--w', w + '%'); return s; }));
    return;
  }
  const novasDe = st.novasDe?.get(id) || '';
  // quem aparece no painel: nome, foto e cor de cada um (e se está online, na privada) também redesenham
  const quem = new Set(); for (const x of c.msgs.slice(-box._limite)) quem.add(x.de);
  if (id.startsWith('p:')) quem.add(id.slice(2));
  let gente = `${eu.estiloMsg}${!!eu.calmo}`;
  for (const q of quem) { const p = q === eu.id ? eu : st.presenca.get(q); gente += p ? `|${p.nome}${p.cor}${p.fotoId}${p.formato}${p.corModo}${p.semCor}` : '|-'; }
  const chave = `${id}|${box._limite}|${c.versao}|${c.msgs.length}|${st.baixandoVersao || 0}|${st.previasVersao || 0}|${st.reciboVersao || 0}|${novasDe}|${gente}`; // (reciboVersao: "Enviando…" vira "Não enviada" com o painel aberto)
  if (box._chave === chave) return;
  box._chave = chave;
  const nFix = c.msgs.filter((x) => x.fix && !x.apagada).length;
  box._fixadas.classList.toggle('oculto', !nFix);
  if (nFix) { box._fixadas.replaceChildren(icone('fixar'), el('span', '', nFix === 1 ? '1 mensagem fixada' : `${nFix} mensagens fixadas`)); }
  const lista = box._msgs;
  const noFim = trocou || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 60;
  const frag = [];
  let anterior = null, diaAnterior = '';
  const mostrar = c.msgs.slice(-box._limite);
  let galeria = null; // a grade aberta (fotos mandadas juntas)
  // voltar a uma conversa aberta há pouco reaproveita as mensagens dela (antes: refeitas do zero a cada troca)
  box._caches ||= new Map();
  const antes = (trocou ? box._caches.get(id) : box._cacheMsgs) || new Map(), novo = new Map();
  let chegaram = 0; // mensagens novas de outros enquanto você lê mais acima
  if (!mostrar.length) {
    const nome = id.startsWith('p:') ? (st.presenca.get(id.slice(2))?.nome || eu.dms[id.slice(2)]?.nome || '') : '';
    frag.push(estadoVazio('balao', nome ? `Diga oi para ${nome}` : 'Nenhuma mensagem', 'vazio-conversa'));
  }
  mostrar.forEach((m, i) => {
    const dia = rotuloDia(m.ts);
    if (dia !== diaAnterior) { frag.push(el('div', 'dia', dia)); diaAnterior = dia; anterior = null; }
    if (m.id === novasDe) { const l = el('div', 'linha-novas'); l.append(el('span', '', 'Novas mensagens')); frag.push(l); anterior = null; }
    if (m.cham) { frag.push(desenharChamada(m, id)); anterior = null; return; }
    if (m.cut) { frag.push(desenharCutucada(m, id)); anterior = null; return; }
    const foto = m.gal && !m.apagada && m.anexo && !m.anexo.doc && m.anexo.mime.startsWith('image/');
    if (foto && galeria?.gal === m.gal && galeria.de === m.de) { galeria.grade.append(itemGaleria(m)); galeria.grade.dataset.n = galeria.grade.children.length; anterior = m; return; }
    if (!foto) galeria = null;
    const cont = anterior && anterior.de === m.de && m.ts - anterior.ts < 5 * 60000;
    // mensagem que não mudou reaproveita o que já está na tela (antes: tudo era refeito a cada mensagem nova)
    const prox = mostrar[i + 1];
    // última de uma sequência: nas bolhas, a hora (e o visto) vão logo embaixo dela
    const fim = !prox || !!prox.cham || !!prox.cut || prox.de !== m.de || prox.ts - m.ts >= 5 * 60000 || rotuloDia(prox.ts) !== dia;
    const ass = assinaturaMsg(m, cont, id, prox) + '|' + fim + (id.startsWith('s:') ? '|' + nomeNoServidor(m.de, '') + corDoCargo(m.de) : '');
    const velha = foto ? null : antes.get(m.id); // a galeria é refeita (as outras fotos entram nela)
    // editando essa mensagem: fica a que está na tela (o "Visto" chegando apagava a edição no meio)
    const d = velha && (velha.ass === ass || velha.el.querySelector('.editar-msg')) ? velha.el : desenharMsg(m, cont, id, prox, fim);
    // áudio tocando: o player continua (antes, o novo aparecia parado e o velho tocava sem controle)
    const pa = velha && d !== velha.el && velha.el.querySelector('.player-audio');
    if (pa?._au && !pa._au.paused) d.querySelector('.player-audio')?.replaceWith(pa);
    if (trocou && d === velha?.el) d.classList.remove('chegou');
    if (foto) {
      const img = d.querySelector('.anexo-img, .anexo-card');
      const grade = el('div', 'galeria'); grade.append(itemGaleria(m)); grade.dataset.n = 1;
      img?.replaceWith(grade);
      galeria = { gal: m.gal, de: m.de, grade };
    }
    // mensagem que acabou de chegar (não na troca de conversa) entra com um deslize curto
    if (!velha && !trocou && box._cacheMsgs && Date.now() - m.ts < 10000 && m.de !== eu.id) chegaram++;
    if (!velha && !trocou && box._cacheMsgs && Date.now() - m.ts < 10000) { d.classList.add('chegou'); d.addEventListener('animationend', () => d.classList.remove('chegou'), { once: true }); }
    novo.set(m.id, { ass, el: d });
    frag.push(d);
    anterior = m;
  });
  box._cacheMsgs = novo;
  box._caches.delete(id); box._caches.set(id, novo);
  while (box._caches.size > 4) box._caches.delete(box._caches.keys().next().value);
  // refazer a lista zera a rolagem: quem estava lendo mais acima voltava para o topo a cada prévia, anexo ou mensagem
  const topo = lista.scrollTop;
  const foco = document.activeElement?.classList.contains('editar-msg') && lista.contains(document.activeElement) ? document.activeElement : null;
  const sel = foco && [foco.selectionStart, foco.selectionEnd];
  lista.replaceChildren(...frag);
  if (foco?.isConnected) { foco.focus({ preventScroll: true }); foco.setSelectionRange(...sel); }
  lista.scrollTop = noFim ? lista.scrollHeight : topo;
  box._colar = noFim;
  // outra conversa: as últimas mensagens sobem uma atrás da outra, de baixo para cima (só as que se vê)
  if (box._entrar) {
    box._entrar = false;
    if (!UI.semMovimento()) {
      const vis = [...lista.children].filter((x) => x.offsetTop + x.offsetHeight > lista.scrollTop).slice(-8).reverse();
      vis.forEach((x, i) => UI.animar(x, [{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 28, easing: UI.MOLA, fill: 'backwards' }));
    }
  }
  // a linha das novas aparece pela primeira vez: a conversa abre nela (se estiver acima do que se vê)
  const ln = novasDe && box._novasRolou !== novasDe ? lista.querySelector('.linha-novas') : null;
  if (ln) {
    box._novasRolou = novasDe;
    const y = ln.getBoundingClientRect().top - lista.getBoundingClientRect().top + lista.scrollTop;
    if (y < lista.scrollTop) { lista.scrollTop = Math.max(0, y - 40); box._colar = false; }
  }
  contarNovas(box, trocou || noFim ? 0 : (box._novas || 0) + chegaram);
}

/** A seta para o fim mostra quantas mensagens chegaram enquanto você lia as antigas. */
function contarNovas(box, n) {
  if (!box._descer || box._novas === n) return;
  box._novas = n;
  box._descer.classList.toggle('tem-novas', n > 0);
  box._descer.lastChild.textContent = n ? (n > 99 ? '99+' : String(n)) + (n === 1 ? ' nova' : ' novas') : '';
  if (n) box._descer.classList.remove('sumida');
}

/** Tudo o que muda o desenho de uma mensagem: se nada disso mudou, o elemento antigo serve. */
function assinaturaMsg(m, cont, id, prox) {
  const minha = m.de === eu.id;
  const p = minha ? eu : st.presenca.get(m.de) || {};
  const link = m.txt && RE_LINK.test(m.txt) ? st.previasVersao || 0 : 0;
  RE_LINK.lastIndex = 0;
  const bx = m.anexo ? st.baixando?.get(m.anexo.nome) : null;
  // as reações entram inteiras: com relógios diferentes, uma reação nova podia vir com a mesma hora e não aparecer
  return [m.ed || 0, m.rts || 0, m.reac ? JSON.stringify(m.reac) : '', m.fts || 0, m.fix || 0, !!m.apagada, !!cont, p.nome, p.cor, p.fotoId, p.formato, p.corModo, p.semCor, link,
    m.anexo ? `${temAnexo.get(m.anexo.nome) || 0}:${bx ? bx.feito + (bx.erro || '') : ''}` : '', // só o estado deste anexo (antes qualquer download refazia todos, e o áudio tocando perdia o player)
    minha ? estadoRecibo(m, id) : '', minha && prox ? `${prox.de === eu.id}${!!prox.apagada}${prox.de === eu.id ? estadoRecibo(prox, id) : ''}` : '', eu.estiloMsg, !!eu.calmo, (({ eb, bp }) => eb + (eb === 'pers' ? JSON.stringify(bp) : ''))(extrasDe(minha ? { eu: true } : { id: m.de }))].join('|');
}

// datas e horas: o formatador é criado uma vez (toLocale* em cada mensagem pesava ao abrir o chat)
const diasCache = new Map(); let diasHoje = '';
function rotuloDia(ts) {
  const d = new Date(ts), hoje = new Date(), chaveHoje = hoje.toDateString() + local();
  if (chaveHoje !== diasHoje) { diasCache.clear(); diasHoje = chaveHoje; }
  const k = d.toDateString();
  let r = diasCache.get(k);
  if (r !== undefined) return r;
  const dias = Math.round((new Date(hoje.toDateString()) - new Date(k)) / 86400000);
  r = dias === 0 ? 'Hoje' : dias === 1 ? 'Ontem' : d.toLocaleDateString(local(), { day: '2-digit', month: '2-digit', year: d.getFullYear() === hoje.getFullYear() ? undefined : 'numeric' });
  diasCache.set(k, r);
  return r;
}
let fmtHora = null, fmtHoraLocal = '';
const hora = (ts) => {
  if (fmtHoraLocal !== local()) { fmtHoraLocal = local(); fmtHora = new Intl.DateTimeFormat(fmtHoraLocal, { hour: '2-digit', minute: '2-digit' }); }
  return fmtHora.format(ts);
};
/** Lista de conversas: hoje a hora, ontem "Ontem", na semana o dia ("Segunda"), depois a data. */
function quandoLista(ts) {
  if (!ts) return '';
  const d = new Date(ts), hoje = new Date();
  const dias = Math.round((new Date(hoje.toDateString()) - new Date(d.toDateString())) / 86400000);
  if (dias <= 0) return hora(ts);
  if (dias === 1) return 'Ontem';
  // o dia inteiro ("Sexta", não "Sex"); em português sem o "-feira"
  if (dias < 7) { const w = d.toLocaleDateString(local(), { weekday: 'long' }).replace(/-feira$/, ''); return w[0].toUpperCase() + w.slice(1); }
  return d.toLocaleDateString(local(), { day: '2-digit', month: '2-digit', year: d.getFullYear() === hoje.getFullYear() ? undefined : '2-digit' });
}

/** O que o recibo mostra (para comparar com o da mensagem seguinte). */
function estadoRecibo(m, id) { return (dadosRecibo(m, id) || []).join('|'); }
function desenharMsg(m, cont, id, proxima, fim = true) {
  const minha = m.de === eu.id;
  const ex = extrasDe(minha ? { eu: true } : { id: m.de });
  const d = el('div', 'msg' + (cont ? ' cont' : '') + (minha ? ' minha' : '') + ' bol-' + ex.eb);
  if (ex.eb === 'pers') pintarBolhaPers(d, ex.bp);
  d.dataset.id = m.id;
  // quem está offline: usa o que ficou guardado (foto, formato), como na lista de offline
  const pessoa = minha ? { id: eu.id, eu: true, nome: eu.nome, cor: eu.cor } : st.presenca.get(m.de) || { ...eu.conhecidos[m.de], id: m.de, nome: eu.conhecidos[m.de]?.nome || m.nome, cor: eu.conhecidos[m.de]?.cor || m.cor };
  const av = avatar(pessoa, 'p');
  // foto e nome abrem o perfil (de quem está online ou de quem já passou pelo grupo)
  const verPerfil = (ev) => {
    ev.stopPropagation();
    if (minha) return abrirMeuPerfil(ev.currentTarget);
    const on = st.presenca.get(m.de), c = eu.conhecidos[m.de];
    abrirCartaoPerfil(on || { ...c, id: m.de, nome: c?.nome || m.nome, cor: c?.cor || m.cor, offline: true }, ev.currentTarget);
  };
  av.classList.add('clicavel'); av.onclick = verPerfil;
  const corpo = el('div', 'corpo');
  if (!cont) {
    const cab = el('div', 'cab');
    const h = el('span', 'hora', hora(m.ts)); h.title = dataCompleta(m.ts);
    const sala = id.startsWith('s:');
    const n0 = minha ? eu.nome : pessoa.nome || m.nome;
    const nome = pintarNome(el('b', 'clicavel', sala ? nomeNoServidor(m.de, n0) : n0), minha ? { eu: true } : { id: m.de }, sala);
    nome.onclick = verPerfil;
    cab.append(nome, h);
    corpo.append(cab);
  }
  if (m.fix && !m.apagada) { const f = el('span', 'marca-fixada'); f.append(icone('fixar'), 'Fixada'); corpo.append(f); }
  if (m.resp && !m.apagada) {
    // trecho da mensagem respondida; clicar leva até ela
    const q = el('button', 'citacao'); q.type = 'button';
    q.append(el('b', '', m.resp.nome), el('span', '', semFormatacao(m.resp.txt || '') || 'mensagem'));
    q.onclick = () => irParaMsg(d.closest('.conversa'), m.resp.id);
    corpo.append(q);
  }
  if (m.enc && !m.apagada) corpo.append(el('span', 'encaminhada', 'Encaminhada'));
  if (m.apagada) corpo.append(el('p', 'apagada', 'Mensagem apagada'));
  if (m.gk && !m.apagada) corpo.append(desenharChaveGif(m, minha));
  if (m.txt && !m.enq && !m.ev && !m.gk) { // enquete, evento e chave do GIF: o texto é só a reserva para versão antiga
    const p = textoComLinks(m.txt, m.de);
    if (p._mencionouVoce && !minha) d.classList.add('menciona-voce');
    if (m.ed) { const e = el('span', 'editada', eu.idioma === 'en' ? '(edited)' : '(editada)'); e.title = dataCompleta(m.ed); p.append(e); }
    corpo.append(p);
    const prev = typeof desenharPrevia === 'function' ? desenharPrevia(m.txt) : null;
    if (prev) corpo.append(prev);
  }
  if (m.anexo) corpo.append(desenharAnexo(m));
  if (m.enq && !m.apagada) corpo.append(desenharEnquete(id, m));
  if (m.ev && !m.apagada) corpo.append(desenharEvento(id, m));
  if (m.reac && Object.keys(m.reac).some((k) => !k.startsWith('§'))) corpo.append(desenharReacoes(id, m));
  if (!m.apagada) {
    // ações ao passar o mouse: reagir, responder, editar (as suas) e o resto no "mais"
    const acoes = el('div', 'msg-acoes');
    const br = botaoIcone('emoji', 'Reagir'); br.onclick = (e) => { e.stopPropagation(); escolherReacao(br, id, m); };
    const bresp = botaoIcone('responder', 'Responder'); bresp.onclick = () => responderMsg(d.closest('.conversa'), m);
    acoes.append(br, bresp);
    if (minha && m.txt && !m.enq && !m.ev) { const be = botaoIcone('lapis', 'Editar'); be.onclick = () => editarNaTela(d, id, m); acoes.append(be); }
    const mais = botaoIcone('mais3', 'Mais');
    const itensMais = () => {
      const itens = [
        { texto: 'Responder', icone: icone('responder'), acao: () => responderMsg(d.closest('.conversa'), m) },
        !minha && !id.startsWith('p:') && idOk(m.de) && (st.presenca.has(m.de) || eu.conhecidos[m.de] || eu.dms[m.de]) && { texto: 'Responder em particular', icone: icone('balao'), acao: () => responderEmParticular(m) },
        { texto: 'Encaminhar', icone: icone('encaminhar'), acao: () => encaminharMsg(mais, m) },
        { texto: m.fix ? 'Desafixar' : 'Fixar', icone: icone('fixar'), acao: () => fixarMsg(id, m) },
      ];
      if (!m.ev) itens.push({ texto: 'Lembrar depois', icone: icone('relogio'), acao: () => menuLembrar({ ancora: d }, id, m) });
      if (m.txt && !m.enq && !m.ev) itens.push({ texto: 'Copiar texto', icone: icone('copiar'), acao: () => navigator.clipboard.writeText(m.txt).then(() => aviso('Copiado.', 'ok')).catch(() => {}) });
      if (minha && m.txt && !m.enq && !m.ev) itens.push({ texto: 'Editar', icone: icone('lapis'), acao: () => editarNaTela(d, id, m) });
      if (minha && !m.ev && dadosRecibo(m, id)) itens.push({ texto: 'Dados da mensagem', icone: icone('checks'), acao: () => dadosDaMensagem(mais, id, m) });
      itens.push('-');
      if (minha) itens.push({ texto: 'Apagar para todos', icone: icone('lixo'), perigo: true, acao: () => apagarMsg(id, m) });
      itens.push({ texto: 'Apagar para mim', icone: icone('lixo'), perigo: true, acao: () => apagarParaMim(id, m) });
      return itens;
    };
    mais.onclick = (e) => { e.stopPropagation(); UI.abrirMenu({ ancora: mais }, itensMais()); };
    acoes.append(mais);
    d.append(acoes);
    d.oncontextmenu = (e) => {
      if (e.target.closest('a, img, video, audio, .anexo-card')) return;
      e.preventDefault(); e.stopPropagation();
      UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ texto: 'Reagir', icone: icone('emoji'), acao: () => escolherReacao(br, id, m) }, ...itensMais()]);
    };
  } else {
    d.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ texto: 'Apagar para mim', icone: icone('lixo'), perigo: true, acao: () => apagarParaMim(id, m) }]); };
  }
  // entregue/visto só na última de uma sequência sua (ou onde o estado muda, para não esconder uma que ficou para trás)
  const mostraRecibo = !proxima || proxima.de !== eu.id || proxima.apagada || estadoRecibo(proxima, id) !== estadoRecibo(m, id);
  const r = minha && mostraRecibo ? recibo(m, id) : null;
  if (document.documentElement.classList.contains('msgs-bolhas')) {
    // nas bolhas: hora e visto juntos, colados embaixo da última bolha da sequência
    if (fim || r) {
      const meta = el('div', 'msg-meta');
      if (fim) { const h = el('span', 'hora', hora(m.ts)); h.title = dataCompleta(m.ts); meta.append(h); }
      if (r) meta.append(r);
      corpo.append(meta);
    }
  } else if (r) { r.classList.add('fixo'); d.append(r); } // sempre no mesmo lugar: canto direito da mensagem, embaixo
  if (minha && !m.apagada && dadosRecibo(m, id)?.[1] === 'falhou') d.classList.add('falhou');
  d.append(av, corpo);
  return d;
}

function desenharReacoes(id, m) {
  const box = el('div', 'reacoes');
  const nomeDe = (x) => (x === eu.id ? 'Você' : st.presenca.get(x)?.nome || eu.conhecidos[x]?.nome || '?');
  for (const [e, ids] of Object.entries(m.reac)) {
    if (e.startsWith('§')) continue; // votos e presença em eventos
    const b = el('button', 'reacao' + (ids.includes(eu.id) ? ' minha' : ''));
    b.type = 'button';
    b.append(el('span', 'e', e), el('span', 'n', String(ids.length)));
    b.title = `${ids.map(nomeDe).join(', ')} reagiu com ${e}`;
    b.onclick = () => reagir(id, m, e);
    box.append(b);
    if (reacaoNova && reacaoNova.msg === m.id && reacaoNova.emoji === e && performance.now() - reacaoNova.t < 1500) { const r = reacaoNova; reacaoNova = null; requestAnimationFrame(() => b.isConnected && festejarReacao(b, r.minha)); }
  }
  return box;
}

/** Troca o texto da mensagem por um campo; Enter salva, Esc cancela. */
function editarNaTela(d, id, m) {
  const p = d.querySelector('.corpo > p');
  if (!p) return;
  const campo = el('textarea', 'editar-msg'); campo.value = semTokensEmoji(m.txt); campo.maxLength = MAX_TEXTO;
  const dica = el('span', 'sub', 'Enter salva · Esc cancela');
  atalhosMarca(campo);
  p.replaceWith(campo); campo.after(dica);
  campo.style.height = Math.min(160, campo.scrollHeight + 2) + 'px';
  campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length);
  let feito = false;
  const fim = (salvar) => {
    if (feito) return; feito = true;
    campo.onblur = null; // senão o blur depois do Esc salvava o que foi cancelado
    campo.replaceWith(p); dica.remove(); // a mensagem pode ser reaproveitada na tela (nada mudou)
    if (salvar) editarMsg(id, m, campo.value);
    const c = convs.get(id); if (c) c.versao++; renderConversas();
  };
  const caixa = d.closest('.conversa');
  campo.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fim(true); caixa?._campo?.focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fim(false); caixa?._campo?.focus(); }
  };
  campo.onblur = () => fim(true);
}

/** ⏱ esperando · ✓ enviado · ✓✓ entregue · ✓✓ azul visto. Na sala, a dica diz quem. */
/** O estado do recibo, sem desenhar: [ícone, classe, dica] (ou null). */
function dadosRecibo(m, id) {
  let para = m.para || [];
  const entr = m.entr || [], vist = leituraLigada(id) ? m.vist || [] : [];
  let nome, cls, dica;
  if (id.startsWith('p:')) {
    const alvo = id.slice(2);
    if (vist.includes(alvo)) { nome = 'checks'; cls = 'visto'; dica = m.vistTs?.[alvo] ? 'Lida ' + quandoRecibo(m.vistTs[alvo]) : 'Visto'; }
    else if (entr.includes(alvo)) { nome = 'checks'; cls = ''; dica = m.entrTs?.[alvo] ? 'Entregue ' + quandoRecibo(m.entrTs[alvo]) : 'Entregue'; }
    else {
      const p = st.presenca.get(alvo);
      const quem = eu.conhecidos[alvo]?.nome || p?.nome || 'A pessoa';
      if (p && podeConversar(p) && tentouHa(m) < ESPERA_ENVIO) { nome = 'relogio'; cls = 'pend'; dica = 'Enviando…'; }
      // offline: fica no relógio e vai sozinha quando a pessoa entrar
      else if (!p) { nome = 'relogio'; cls = 'pend espera'; dica = `Vai quando ${quem} entrar`; }
      else {
        nome = 'naoEnviada'; cls = 'falhou';
        dica = !podeConversar(p) ? `${quem} está numa versão antiga` : 'Não chegou';
      }
    }
  } else {
    para = para.filter(contaNoVisto); // (mensagens antigas guardaram as cópias de teste)
    if (!para.length) return null;
    const nomeDe = (x) => st.presenca.get(x)?.nome || eu.conhecidos[x]?.nome || '?';
    if (para.every((x) => vist.includes(x))) { nome = 'checks'; cls = 'visto'; }
    else if (para.every((x) => entr.includes(x))) { nome = 'checks'; cls = ''; }
    else if (entr.length) { nome = 'checks'; cls = 'parcial'; }
    else if (tentouHa(m) < ESPERA_ENVIO && para.some((x) => st.presenca.get(x)?.porta)) { nome = 'relogio'; cls = 'pend'; }
    else if (!para.some((x) => st.presenca.has(x))) { nome = 'relogio'; cls = 'pend espera'; } // todos offline: vai quando alguém entrar
    else { nome = 'naoEnviada'; cls = 'falhou'; }
    const linhas = [];
    const v = para.filter((x) => vist.includes(x)), e = para.filter((x) => entr.includes(x) && !vist.includes(x)), n = para.filter((x) => !entr.includes(x));
    if (v.length) linhas.push('Visto: ' + v.map(nomeDe).join(', '));
    if (e.length) linhas.push('Entregue: ' + e.map(nomeDe).join(', '));
    const antigo = (x) => { const p = st.presenca.get(x); return p && !podeConversar(p) ? ' (versão antiga)' : ''; };
    if (n.length) linhas.push((cls === 'pend espera' ? 'Vai quando entrarem: ' : 'Não recebeu: ') + n.map((x) => nomeDe(x) + antigo(x)).join(', '));
    dica = linhas.join('\n');
  }
  return [nome, cls, dica];
}
/** Hora de um recibo para ler: hoje só a hora, ontem "Ontem 14:32", antes "16/12 14:32". */
function quandoRecibo(ts) {
  if (!ts) return '—';
  const d = new Date(ts), dias = Math.round((new Date(new Date().toDateString()) - new Date(d.toDateString())) / 864e5);
  if (dias <= 0) return hora(ts);
  if (dias === 1) return 'Ontem ' + hora(ts);
  return d.toLocaleDateString(local(), { day: '2-digit', month: '2-digit' }) + ' ' + hora(ts);
}
/** Dados da mensagem: enviada, entregue e lida, com a hora de cada pessoa nos grupos e salas. */
function dadosDaMensagem(ancora, id, m) {
  const box = el('div', 'dados-msg');
  const linha = (ic, cls, rot, quando) => {
    const l = el('div', 'dm-linha');
    const i = el('span', 'dm-ic'); i.append(icone(ic, 'recibo ' + cls));
    l.append(i, el('span', 'dm-rot', rot), el('span', 'dm-hora', quando));
    return l;
  };
  box.append(el('div', 'dm-titulo', 'Dados da mensagem'), linha('relogio', '', 'Enviada', quandoRecibo(m.ts)));
  const entr = m.entr || [], vistOn = leituraLigada(id), vist = vistOn ? m.vist || [] : [];
  const et = m.entrTs || {}, vt = m.vistTs || {};
  if (id.startsWith('p:')) {
    const alvo = id.slice(2);
    if (vistOn) box.append(linha('checks', 'visto', 'Lida', vist.includes(alvo) ? quandoRecibo(vt[alvo]) : '—'));
    box.append(linha('checks', '', 'Entregue', entr.includes(alvo) ? quandoRecibo(et[alvo]) : '—'));
  } else {
    const nomeDe = (x) => st.presenca.get(x)?.nome || eu.conhecidos[x]?.nome || '?';
    const para = (m.para || []).filter(contaNoVisto);
    const grupo = (titulo, ic, cls, quem, ts) => {
      if (!quem.length) return;
      box.append(el('div', 'dm-sec', titulo));
      for (const x of quem.sort((a, b) => (ts[a] || 0) - (ts[b] || 0))) box.append(linha(ic, cls, nomeDe(x), quandoRecibo(ts[x])));
    };
    grupo('Lida por', 'checks', 'visto', para.filter((x) => vist.includes(x)), vt);
    grupo('Entregue a', 'checks', '', para.filter((x) => entr.includes(x) && !vist.includes(x)), et);
    const falta = para.filter((x) => !entr.includes(x));
    if (falta.length) { box.append(el('div', 'dm-sec', 'Ainda não recebeu')); for (const x of falta) box.append(linha('relogio', 'pend', nomeDe(x), '')); }
  }
  UI.abrirMenu({ ancora }, [{ elemento: box }]);
}
/** Sem chegar depois disso: "Não enviada" com Reenviar (em vez do relógio para sempre). */
const ESPERA_ENVIO = 15000;
const tentouHa = (m) => Date.now() - (m.tent || m.ts);
let tReciboPend = null;
/** curto: só o símbolo (lista de conversas). */
function recibo(m, id, curto = false) {
  const d = dadosRecibo(m, id);
  if (!d) return null;
  const w = el('span', 'recibo-wrap'); w.append(icone(d[0], 'recibo ' + d[1])); w.title = d[2];
  if (d[1] === 'pend') {
    // passa para "Não enviada" sozinho quando acabar a espera
    const quando = Date.now() + ESPERA_ENVIO - tentouHa(m) + 300;
    if (!tReciboPend || quando < tReciboPend.q) { clearTimeout(tReciboPend?.t); tReciboPend = { q: quando, t: setTimeout(() => { tReciboPend = null; st.reciboVersao = (st.reciboVersao || 0) + 1; renderConversas(); renderListaConversas(); }, quando - Date.now()) }; }
  }
  if (d[1] === 'falhou' && !curto) {
    w.classList.add('falhou');
    const b = el('button', 'reenviar', 'Reenviar'); b.type = 'button';
    b.onclick = (e) => { e.stopPropagation(); reenviarMsg(m, id); };
    w.append(el('span', '', 'Não enviada'), b);
  }
  return w;
}
function reenviarMsg(m, id) {
  m.tent = Date.now();
  const c = convs.get(id); if (c) gravarConv(c);
  if (id.startsWith('p:')) {
    const p = st.presenca.get(id.slice(2));
    if (p?.porta && podeConversar(p)) enviarDireto(p.ip, p.porta, pacote(id, [m]));
    else aviso(`${eu.conhecidos[id.slice(2)]?.nome || 'A pessoa'} está offline.`);
  } else if (id.startsWith('g:') && !destinatarios(id).length) aviso('Ninguém do grupo está online.');
  else mandarParaTodos(id, [m]);
  renderConversas(); renderListaConversas();
}

const RE_LINK = /\bhttps?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]*~|]/gi; // não termina em * ~ | (fim de **negrito** em volta do link)
/** Nomes que podem ser mencionados com @ (online, quem já passou pelo grupo e você), maiores primeiro. */
function nomesMencionaveis() {
  const s = new Set([eu.nome, ...[...st.presenca.values()].map((p) => p.nome), ...Object.values(eu.conhecidos).map((c) => c.nome), ...Object.keys(eu.tags)].filter(Boolean));
  return [...s].sort((a, b) => b.length - a.length);
}
/** Cartão de perfil de quem foi mencionado: online primeiro, depois quem já passou pelo grupo. */
function abrirPerfilPorNome(nome, ancora) {
  const n = nome.toLowerCase();
  if (n === (eu.nome || '').toLowerCase() || n === minhaTag()) return abrirMeuPerfil(ancora);
  const dono = donoDaTag(n);
  if (dono && st.presenca.get(dono)) return abrirCartaoPerfil(st.presenca.get(dono), ancora);
  if (dono && eu.conhecidos[dono]) return abrirCartaoPerfil({ id: dono, ...eu.conhecidos[dono], offline: true }, ancora);
  const on = [...st.presenca.values()].find((p) => (p.nome || '').toLowerCase() === n);
  if (on) return abrirCartaoPerfil(on, ancora);
  const c = Object.entries(eu.conhecidos).find(([, c]) => (c.nome || '').toLowerCase() === n);
  if (c) abrirCartaoPerfil({ id: c[0], ...c[1], offline: true }, ancora);
}
/** A mensagem tem @SeuNome? (para o @ vermelho na sala e no servidor) */
function mencionaEu(t) {
  const meus = [eu.nome, minhaTag()].filter(Boolean).map(escRe);
  return meus.length > 0 && typeof t === 'string' && t.includes('@') && new RegExp('@(' + meus.join('|') + ')(?![\\p{L}\\p{N}_.])', 'iu').test(t);
}
/** Salas com mensagem não lida (fora as silenciadas) e com menção a você (todas). */
function avisosSalas(srv = st.srv) {
  const v = st.srv; st.srv = srv;
  let visiveis;
  try { visiveis = new Set([...salasVisiveis().map((s) => 's:' + s.id), ...(srv === (st.salaSrv || 'geral') ? ['s:' + st.sala] : [])]); } finally { st.srv = v; }
  let nl = 0, mencoes = 0;
  for (const [id, x] of st.naoLidasSala || []) {
    if (!visiveis.has(id)) continue;
    const men = st.mencoesSala?.get(id) || 0;
    if (!silenciada(id)) nl += x;
    mencoes += men; // menção conta mesmo na silenciada
  }
  return { nl, mencoes };
}
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Coloca um pedaço de texto puro em `p`, com cada @Nome conhecido destacado. */
function textoComMencoes(p, t) {
  const nomes = nomesMencionaveis();
  if (!nomes.length || !t.includes('@')) { p.append(t); return; }
  const re = new RegExp('@(' + nomes.map(escRe).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  let i = 0;
  for (const m of t.matchAll(re)) {
    if (m.index > i) p.append(t.slice(i, m.index));
    const voce = m[1].toLowerCase() === (eu.nome || '').toLowerCase() || m[1].toLowerCase() === minhaTag();
    const s = el('span', 'mencao' + (voce ? ' voce' : ''), m[0]);
    s.onclick = (ev) => { ev.stopPropagation(); abrirPerfilPorNome(m[1], s); };
    p.append(s);
    if (voce) p._mencionouVoce = true;
    i = m.index + m[0].length;
  }
  if (i < t.length) p.append(t.slice(i));
}
// ------------------------------------------------------------ formatação: **negrito**, *itálico*, __sublinhado__, ~~riscado~~, `código`, ||spoiler||
const RE_FMT = /```(?:[\w+#-]{0,15}\n)?(?<bloco>[\s\S]+?)```|`(?<cod>[^`\n]+)`|\|\|(?<spoiler>[\s\S]+?)\|\||\*\*\*(?!\s)(?<ni>[\s\S]+?)\*\*\*|\*\*(?!\s)(?<n>[\s\S]+?)\*\*|__(?!\s)(?<u>[\s\S]+?)__|~~(?!\s)(?<s>[\s\S]+?)~~|(?<![\p{L}\p{N}*\\])\*(?![\s*])(?<i>[^*\n]*?[\p{L}\p{N}][^*\n]*?)(?<!\s)\*(?![\p{L}\p{N}*])|(?<![\p{L}\p{N}_\\])_(?![\s_])(?<i2>[^_\n]*?[\p{L}\p{N}][^_\n]*?)(?<!\s)_(?![\p{L}\p{N}_])/gu;
/** Monta o texto com a formatação (sempre com textContent; o que sobra vai para `folha`). Até 4 níveis um dentro do outro. */
function formatar(dest, t, folha, nivel = 0) {
  if (nivel > 4 || !/[`|*_~]/.test(t)) { folha(dest, t); return; }
  // marca que cai dentro de um endereço (um _ ou * no link) não é formatação
  const links = t.includes('://') ? [...t.matchAll(RE_LINK)].map((l) => [l.index, l.index + l[0].length]) : [];
  const noLink = (k) => links.some(([a, b]) => k > a && k < b);
  let i = 0;
  for (const m of t.matchAll(RE_FMT)) {
    if (m.index < i || noLink(m.index) || noLink(m.index + m[0].length - 1)) continue;
    if (m.index > i) folha(dest, t.slice(i, m.index));
    i = m.index + m[0].length;
    const g = m.groups;
    if (g.bloco != null) {
      const cx = el('div', 'cod-caixa'), pre = el('pre', 'cod-bloco'), cp = botaoIcone('copiar', 'Copiar');
      pre.textContent = g.bloco.replace(/^\n+|\n+$/g, '');
      cp.classList.add('cod-copiar');
      cp.onclick = (e) => { e.stopPropagation(); navigator.clipboard.writeText(pre.textContent).then(() => aviso('Copiado.', 'ok')).catch(() => {}); };
      cx.append(pre, cp); dest.append(cx); continue;
    }
    if (g.cod != null) { dest.append(el('code', 'cod', g.cod)); continue; }
    if (g.spoiler != null) {
      const sp = el('span', 'spoiler'); sp.tabIndex = 0; sp.dataset.dica = 'Spoiler';
      const revelar = (e) => { if (sp.classList.contains('visto')) return; e.stopPropagation(); e.preventDefault(); sp.classList.add('visto'); delete sp.dataset.dica; sp.removeAttribute('tabindex'); };
      sp.addEventListener('click', revelar, true);
      sp.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') revelar(e); };
      formatar(sp, g.spoiler, folha, nivel + 1); dest.append(sp); continue;
    }
    if (g.ni != null) { const b = el('strong'), e = el('em'); formatar(e, g.ni, folha, nivel + 1); b.append(e); dest.append(b); continue; }
    const [tag, dentro] = g.n != null ? ['strong', g.n] : g.u != null ? ['u', g.u] : g.s != null ? ['s', g.s] : ['em', g.i ?? g.i2];
    const e = el(tag); formatar(e, dentro, folha, nivel + 1); dest.append(e);
  }
  if (i < t.length) folha(dest, t.slice(i));
}
/** O texto sem as marcas de formatação (prévia da lista, aviso no canto). */
function semFormatacao(t) {
  if (RE_LINHA_MARCA.test(t) && !t.includes('```')) t = t.replace(/^\s{0,4}(?:>(?: |$)|(?:#{1,3}|-#) (?=\S))/gm, '').replace(/^\s{0,4}[-*] (?=\S)/gm, '• ');
  if (!/[`|*_~]/.test(t)) return t;
  return t.replace(RE_FMT, (...a) => { const g = a.at(-1); return g.spoiler != null ? '▒▒▒' : g.bloco ?? g.cod ?? g.ni ?? g.n ?? g.u ?? g.s ?? g.i ?? g.i2 ?? a[0]; });
}
// citação pode ficar vazia ("> "); título, miúdo e lista só valem com texto depois do espaço
const RE_LINHA = /^\s{0,4}(?:(>)(?: |$)|(#{1,3}|-#|[-*]|\d{1,3}\.) (?=\S))/;
const RE_LINHA_MARCA = /^\s{0,4}(?:>(?: |$)|(?:#{1,3}|-#|[-*]|\d{1,3}\.) (?=\S))/m;
function textoComLinks(t, de) {
  const p = el('p');
  let emj = 0;
  // emojis do servidor (<:nome:arquivo>) viram imagem; o resto segue para menções
  const folha = (dest, x) => { emj += textoComEmojisSrv(dest, x, textoComMencoes, de); };
  const comLinks = (dest, x) => {
    let i = 0;
    for (const m of x.matchAll(RE_LINK)) {
      if (m.index > i) folha(dest, x.slice(i, m.index));
      const a = el('a', 'link', m[0]);
      a.href = '#'; a.title = m[0]; a._url = m[0];
      a.onclick = (e) => { e.preventDefault(); invoke('abrir_url', { url: m[0] }).catch(() => {}); };
      dest.append(a);
      i = m.index + m[0].length;
    }
    if (i < x.length) folha(dest, x.slice(i));
  };
  // marcas de linha (fora de bloco de código): "> " citação, "# " a "### " título, "-# " texto miúdo, "- " ou "* " lista, "1. " lista numerada
  if (RE_LINHA_MARCA.test(t) && !t.includes('```')) {
    const grupos = [];
    for (const l of t.split('\n')) {
      const m = l.match(RE_LINHA), mk = m && (m[1] || m[2]);
      const k = !m ? '' : mk === '>' ? 'q' : mk[0] === '#' ? 'h' + mk.length : mk === '-#' ? 'sub' : /\d/.test(mk) ? 'ol' : 'li';
      const txt = m ? l.slice(m[0].length) : l, g = grupos.at(-1);
      // citação e texto comum juntam linhas seguidas; título, miúdo e item são uma linha cada
      if (g && g.k === k && (k === 'q' || k === '')) g.l.push(txt); else grupos.push({ k, l: [txt], n: mk, rec: m ? m[0].length - m[0].trimStart().length : 0 });
    }
    for (const g of grupos) {
      const txt = g.l.join('\n');
      if (!g.k) { if (txt) formatar(p, txt, comLinks); continue; }
      const b = el('span', 'md-' + g.k);
      if (g.k === 'ol') b.dataset.n = g.n;
      if ((g.k === 'li' || g.k === 'ol') && g.rec >= 2) b.classList.add('md-sub-item');
      formatar(b, txt, comLinks);
      p.append(b);
    }
  } else formatar(p, t, comLinks);
  if (p.querySelector('.mencao.voce')) p._mencionouVoce = true; // a menção pode estar dentro de um negrito
  // só emojis (até 3): maiores, como nos apps de conversa
  const t2 = emj ? t.replace(RE_TOKEN_EMOJI, '\uE000') : t, n2 = [...t2.matchAll(/\p{Extended_Pictographic}|\uE000/gu)].length;
  if (/^(\p{Extended_Pictographic}|‍|️|\uE000|\s){1,12}$/u.test(t2) && n2 <= 3) p.classList.add('so-emoji');
  return p;
}

// ------------------------------------------------------------ prévia de links (YouTube e sites)
const previas = new Map(); // url -> dados | null (sem prévia) | 'buscando'
function desenharPrevia(txt) {
  const url = txt.match(RE_LINK)?.[0];
  if (!url || eu.previaLinks === false) return null; // desligada: o PC não abre o site (o site não fica sabendo do seu IP)
  const p = previas.get(url);
  if (p === undefined) {
    previas.set(url, 'buscando');
    invoke('previa_link', { url }).then((d) => { previas.set(url, d || null); if (d) { st.previasVersao = (st.previasVersao || 0) + 1; renderConversas(); } })
      .catch(() => previas.set(url, null));
    return null;
  }
  if (!p || p === 'buscando') return null;
  const abrir = () => invoke('abrir_url', { url }).catch(() => {});
  const card = el('div', 'previa-link');
  if (/^#[0-9a-f]{3,8}$/i.test(p.cor || '')) card.style.borderLeftColor = p.cor;
  if (p.site) card.append(el('span', 'site', texto(p.site, 60)));
  if (p.autor) card.append(el('span', 'autor', texto(p.autor, 60)));
  if (p.titulo) { const a = el('a', 'titulo', texto(p.titulo, 200)); a.href = '#'; a.onclick = (e) => { e.preventDefault(); abrir(); }; card.append(a); }
  if (p.descricao) card.append(el('span', 'desc', texto(p.descricao, 300)));
  if (typeof p.imagem === 'string' && p.imagem.startsWith('data:image/')) {
    const fig = el('button', 'imagem' + (p.video ? ' video' : '')); fig.type = 'button'; fig.title = p.video ? 'Assistir' : 'Abrir';
    const img = el('img'); img.src = p.imagem; img.alt = ''; img.loading = 'lazy';
    fig.append(img);
    if (p.video) fig.append(el('span', 'play'));
    fig.onclick = abrir;
    card.append(fig);
  }
  return card;
}

// ------------------------------------------------------------ anexos
const temAnexo = new Map(); // nome -> tamanho (ou 0 = não tem)
st.baixando = new Map();     // nome -> { feito, total, erro }
function urlAnexo(nome) { return `http://anexo.localhost/${nome}`; }
const tamanho = (b) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1).replace('.', ',')} MB`);

function itemGaleria(m) {
  const i = el('div', 'gal-item'); i.append(desenharAnexo(m));
  return i;
}
/** Mídias da conversa: todas as fotos e vídeos, da mais nova para a mais antiga. */
async function abrirMidias(conv) {
  const c = await carregarConv(conv);
  const lista = c.msgs.filter((m) => m.anexo && !m.apagada && !m.anexo.doc && !m.anexo.fig && /^(image|video)\//.test(m.anexo.mime)).reverse();
  const dlg = el('dialog', 'dlg-midias'), f = el('form', 'dlg'); f.method = 'dialog';
  const x = el('button', 'fechar'); x.value = 'x'; x.setAttribute('aria-label', 'Fechar'); x.append(icone('fechar'));
  const grade = el('div', 'midias-grade');
  if (!lista.length) grade.append(estadoVazio('imagem', 'Nenhuma foto ou vídeo', 'pequeno'));
  for (const m of lista) {
    const b = el('button', 'midia'); b.type = 'button';
    const a = m.anexo, tem = m.de === eu.id || temAnexo.get(a.nome) > 0;
    if (tem && a.mime.startsWith('image/')) { const i = el('img'); i.src = urlAnexo(a.nome); i.loading = 'lazy'; i.alt = a.original; b.append(i); }
    else if (tem) { const v = el('video'); v.src = urlAnexo(a.nome); v.preload = 'metadata'; v.muted = true; b.append(v, el('span', 'midia-play')); }
    else b.append(icone(a.mime.startsWith('video/') ? 'videoArq' : 'imagem'));
    b.title = a.original + ' · ' + new Date(m.ts).toLocaleDateString(local());
    b.onclick = () => { dlg.close(); if (a.mime.startsWith('image/') && tem) abrirImagem(a, m); else { const box = [...document.querySelectorAll('.conversa')].find((x) => x._conv === conv && x.offsetParent); if (box) irParaMsg(box, m.id); } };
    grade.append(b);
  }
  // abas: mídias, arquivos (documentos, áudios e o resto) e links
  const irMsg = (m) => { dlg.close(); const box = [...document.querySelectorAll('.conversa')].find((y) => y._conv === conv && y.offsetParent); if (box) irParaMsg(box, m.id); };
  const quando = (m) => new Date(m.ts).toLocaleDateString(local(), { day: '2-digit', month: '2-digit', year: '2-digit' });
  const listaArq = el('div', 'midias-lista oculto'), listaLinks = el('div', 'midias-lista oculto');
  const arqs = c.msgs.filter((m) => m.anexo && !m.apagada && !m.anexo.fig && !lista.includes(m)).reverse().slice(0, 300);
  for (const m of arqs) {
    const a = m.anexo, b = el('button', 'midias-linha'); b.type = 'button';
    b.append(icone(a.mime.startsWith('audio/') ? 'musica' : 'arquivo'), el('span', 'ml-nome', a.original), el('small', '', tamanho(a.tam || 0) + ' · ' + quando(m)));
    b.onclick = () => irMsg(m);
    listaArq.append(b);
  }
  if (!arqs.length) listaArq.append(estadoVazio('arquivo', 'Nenhum arquivo', 'pequeno'));
  let nLinks = 0;
  for (const m of [...c.msgs].reverse()) {
    if (m.apagada || !m.txt || !m.txt.includes('://')) continue;
    for (const [url] of m.txt.matchAll(RE_LINK)) {
      if (++nLinks > 300) break;
      const b = el('button', 'midias-linha'); b.type = 'button'; b.title = url;
      b.append(icone('link'), el('span', 'ml-nome', url), el('small', '', (m.de === eu.id ? eu.nome : m.nome) + ' · ' + quando(m)));
      b.onclick = () => invoke('abrir_url', { url }).catch(() => {});
      b.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ texto: 'Ir para a mensagem', icone: icone('balao'), acao: () => irMsg(m) }, { texto: 'Copiar link', icone: icone('copiar'), acao: () => navigator.clipboard.writeText(url).then(() => aviso('Link copiado.', 'ok')).catch(() => {}) }]); };
      listaLinks.append(b);
    }
  }
  if (!nLinks) listaLinks.append(estadoVazio('link', 'Nenhum link', 'pequeno'));
  const abas = el('div', 'abas'), partes = [grade, listaArq, listaLinks];
  ['Mídias', 'Arquivos', 'Links'].forEach((t, i) => {
    const b = el('button', 'aba' + (i ? '' : ' sel'), t); b.type = 'button';
    b.onclick = () => { abas.querySelectorAll('.aba').forEach((y, j) => y.classList.toggle('sel', j === i)); partes.forEach((y, j) => y.classList.toggle('oculto', j !== i)); };
    abas.append(b);
  });
  f.append(x, el('h2', '', 'Mídias'), abas, grade, listaArq, listaLinks);
  dlg.append(f); document.body.append(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}
function desenharAnexo(m) {
  const a = m.anexo, minha = m.de === eu.id;
  const tem = minha || temAnexo.get(a.nome) > 0;
  if (!minha && !temAnexo.has(a.nome)) {
    temAnexo.set(a.nome, 0);
    invoke('anexo_tem', { nome: a.nome }).then((t) => { if (t) { temAnexo.set(a.nome, t); st.baixandoVersao = (st.baixandoVersao || 0) + 1; renderConversas(); } }).catch(() => {});
  }
  const tipo = a.doc ? 'doc' : a.mime.split('/')[0];
  if (tem && tipo === 'image') {
    const img = el('img', 'anexo-img' + (a.fig ? ' figurinha' : '') + (a.gif ? ' gif' : '')); img.src = urlAnexo(a.nome); img.alt = a.original; img.loading = 'lazy';
    if (!a.fig) img.title = a.original;
    if (!a.fig) img.onclick = () => abrirImagem(a, m);
    img.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); menuAnexo({ x: e.clientX, y: e.clientY }, a); };
    if (a.gif || a.mime === 'image/gif') vigiarGif(img);
    return img;
  }
  if (tem && tipo === 'video') {
    const v = el('video', 'anexo-video'); v.src = urlAnexo(a.nome); v.controls = true; v.preload = 'metadata';
    v.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); menuAnexo({ x: e.clientX, y: e.clientY }, a); };
    return v;
  }
  if (tem && tipo === 'audio') {
    const p = playerAudio(urlAnexo(a.nome), a.tam);
    p.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); menuAnexo({ x: e.clientX, y: e.clientY }, a); };
    return p;
  }
  // cartão do arquivo; mídia que ainda não está aqui (grande, ou apagada) ganha o ícone do tipo e baixa ao clicar
  const midia = ['image', 'video', 'audio'].includes(tipo);
  const card = el('div', 'anexo-card' + (midia && !tem ? ' pendente' : ''));
  const ic = icone(tipo === 'image' || (tipo === 'doc' && a.mime.startsWith('image/')) ? 'imagem' : tipo === 'audio' ? 'musica' : tipo === 'video' ? 'videoArq' : 'arquivo');
  const info = el('div', 'info'); info.append(el('b', '', a.original));
  const b = st.baixando.get(a.nome);
  const sub = el('span', 'sub', b && !b.erro ? `${Math.round((b.feito / Math.max(1, b.total)) * 100)}% · ${tamanho(a.tam)}` : b?.erro ? b.erro : tamanho(a.tam));
  info.append(sub);
  card.append(ic, info);
  if (b && !b.erro) {
    const barra = el('div', 'barra-prog'); const n = el('i'); n.style.width = `${(b.feito / Math.max(1, b.total)) * 100}%`; barra.append(n); info.append(barra);
  } else if (tem) {
    const prog = ehExecutavel(a.nome);
    const abrir = el('button', 'btn pequeno', prog ? 'Mostrar na pasta' : 'Abrir'); abrir.onclick = () => invoke('anexo_abrir', { nome: a.nome, pasta: prog }).catch((e) => { aviso('Não foi possível concluir.', true); registrar('erro', String(e)); });
    const salvar = el('button', 'btn pequeno fantasma', 'Salvar'); salvar.onclick = () => invoke('anexo_salvar', { nome: a.nome, original: a.original }).catch((e) => { aviso('Não foi possível concluir.', true); registrar('erro', String(e)); });
    card.append(abrir, salvar);
  } else {
    const baixar = el('button', 'gota baixar-anexo'); baixar.type = 'button'; baixar.append(icone('baixar')); baixar.title = 'Baixar';
    baixar.setAttribute('aria-label', `Baixar ${a.original}`);
    baixar.onclick = (e) => { e.stopPropagation(); baixarAnexo(m); };
    if (midia) card.onclick = () => baixarAnexo(m);
    card.append(baixar);
  }
  card.oncontextmenu = (e) => { if (!tem) return; e.preventDefault(); e.stopPropagation(); menuAnexo({ x: e.clientX, y: e.clientY }, a); };
  return card;
}
// ------------------------------------------------------------ ver imagem (em destaque, com zoom)
function abrirImagem(a, m) {
  fecharImagem();
  // as imagens da mesma conversa, para passar com as setas
  const box = document.querySelector(`.msg[data-id="${CSS.escape(m.id)}"]`)?.closest('.conversa');
  const c = box ? convs.get(box._conv) : null;
  const lista = (c?.msgs || [m]).filter((x) => x.anexo?.mime.startsWith('image/') && (x.de === eu.id || temAnexo.get(x.anexo.nome) > 0));
  let i = Math.max(0, lista.findIndex((x) => x.id === m.id));
  // diálogo: fica por cima de tudo, até das configurações (o Armazenamento abre imagens de lá)
  const v = el('dialog', 'ver-imagem');
  v.tabIndex = -1;
  const palco = el('div', 'ver-palco');
  const img = el('img'); img.draggable = false;
  palco.append(img);
  const barra = el('div', 'ver-barra');
  const info = el('div', 'ver-info');
  const b = (ic, t, f) => { const x = el('button', 'ver-b'); x.type = 'button'; x.title = t; x.setAttribute('aria-label', t); x.append(typeof ic === 'string' && ICONES[ic] ? icone(ic) : ic); x.onclick = (e) => { e.stopPropagation(); f(); }; return x; };
  let zoom = 1, dx = 0, dy = 0;
  const aplicar = () => { img.style.transform = `translate(${dx}px, ${dy}px) scale(${zoom})`; v.classList.toggle('ampliada', zoom > 1); };
  const zoomar = (f, cx = innerWidth / 2, cy = innerHeight / 2) => {
    const novo = Math.min(8, Math.max(1, zoom * f));
    // mantém o ponto embaixo do mouse no lugar
    const r = palco.getBoundingClientRect();
    const px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    dx = px - (px - dx) * (novo / zoom); dy = py - (py - dy) * (novo / zoom);
    zoom = novo;
    if (zoom === 1) { dx = 0; dy = 0; }
    aplicar();
  };
  const mostrar = () => {
    const x = lista[i] || m;
    img.src = urlAnexo(x.anexo.nome);
    zoom = 1; dx = 0; dy = 0; aplicar();
    info.replaceChildren(el('b', '', x.anexo.original), el('span', '', `${x.nome || ''} · ${dataCompleta(x.ts)} · ${tamanho(x.anexo.tam)}`));
    ant.disabled = i <= 0; prox.disabled = i >= lista.length - 1;
  };
  const ant = b(el('span', '', '‹'), 'Anterior', () => { if (i > 0) { i--; mostrar(); } });
  const prox = b(el('span', '', '›'), 'Próxima', () => { if (i < lista.length - 1) { i++; mostrar(); } });
  ant.classList.add('ver-nav', 'esq'); prox.classList.add('ver-nav', 'dir');
  const atual = () => (lista[i] || m).anexo;
  barra.append(
    b(el('span', 'txt', '−'), 'Diminuir', () => zoomar(1 / 1.4)),
    b(el('span', 'txt', '+'), 'Aumentar', () => zoomar(1.4)),
    b(el('span', 'txt', '1:1'), 'Tamanho real', () => { zoom = Math.max(1, img.naturalWidth / img.clientWidth); dx = 0; dy = 0; aplicar(); }),
    b('copiar', 'Copiar imagem (Ctrl+C)', () => copiarImagem(atual())),
    b('baixar', 'Salvar em Downloads', () => invoke('anexo_salvar', { nome: atual().nome, original: atual().original }).catch((e) => { aviso('Não foi possível concluir.', true); registrar('erro', String(e)); })),
    b('destacar', 'Abrir no Windows', () => invoke('anexo_abrir', { nome: atual().nome, pasta: false }).catch(() => {})),
    b('fechar', 'Fechar (Esc)', fecharImagem),
  );
  v.append(palco, info, barra);
  if (lista.length > 1) v.append(ant, prox);
  document.body.append(v);
  v._fechar = () => { if (v.open) v.close(); v.remove(); };
  v.addEventListener('cancel', (e) => { e.preventDefault(); fecharImagem(); });
  v.showModal();
  mostrar();
  v.focus();
  // fechar clicando fora da imagem; roda do mouse dá zoom; arrastar move quando ampliada
  v.addEventListener('click', (e) => { if (e.target === v || e.target === palco) fecharImagem(); });
  v.addEventListener('wheel', (e) => { e.preventDefault(); if (e.deltaY) zoomar(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
  v.addEventListener('keydown', (e) => { if (e.ctrlKey && (e.key === 'c' || e.key === 'C') && !getSelection()?.toString()) { e.preventDefault(); copiarImagem(atual()); } });
  img.addEventListener('dblclick', (e) => zoomar(zoom > 1 ? 1 / zoom : 2.5, e.clientX, e.clientY));
  img.addEventListener('pointerdown', (e) => {
    if (zoom <= 1) return;
    img.setPointerCapture(e.pointerId);
    let x = e.clientX, y = e.clientY;
    const mv = (ev) => { dx += ev.clientX - x; dy += ev.clientY - y; x = ev.clientX; y = ev.clientY; aplicar(); };
    img.addEventListener('pointermove', mv);
    // pointerup, cancelamento ou Alt+Tab no meio: a imagem não fica grudada no mouse
    const fim = () => { img.removeEventListener('pointermove', mv); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) img.removeEventListener(t, fim); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) img.addEventListener(t, fim);
  });
  v.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fecharImagem();
    else if (e.key === 'ArrowLeft') ant.click();
    else if (e.key === 'ArrowRight') prox.click();
    else if (e.key === '+' || e.key === '=') zoomar(1.4);
    else if (e.key === '-') zoomar(1 / 1.4);
  });
  UI.animar(v, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  UI.animar(img, [{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 220, easing: UI.SUAVE });
}
function fecharImagem() { document.querySelector('.ver-imagem')?._fechar(); }

/** Copiar a imagem para colar em outro lugar (a área de transferência só aceita PNG). */
async function copiarImagem(a) {
  try {
    const b = await (await fetch(urlAnexo(a.nome))).blob();
    let png = b;
    if (b.type !== 'image/png') {
      const bmp = await createImageBitmap(b);
      const c = new OffscreenCanvas(bmp.width, bmp.height); c.getContext('2d').drawImage(bmp, 0, 0); bmp.close();
      png = await c.convertToBlob({ type: 'image/png' });
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    aviso('Imagem copiada.', 'ok');
  } catch (e) { aviso('Não foi possível copiar.', true); registrar('aviso', 'copiar imagem: ' + e); }
}
function menuAnexo(pos, a) {
  if (a.fig) return UI.abrirMenu(pos, [{ texto: 'Salvar nas figurinhas', icone: icone('figurinha'), acao: () => salvarFigurinha(a) }]);
  UI.abrirMenu(pos, [
    a.mime?.startsWith('image/') && { texto: 'Copiar imagem', icone: icone('copiar'), acao: () => copiarImagem(a) },
    { texto: ehExecutavel(a.nome) ? 'Mostrar na pasta' : 'Abrir', acao: () => invoke('anexo_abrir', { nome: a.nome, pasta: ehExecutavel(a.nome) }).catch(() => {}) },
    { texto: 'Salvar em Downloads', icone: icone('baixar'), acao: () => invoke('anexo_salvar', { nome: a.nome, original: a.original }).catch((e) => { aviso('Não foi possível concluir.', true); registrar('erro', String(e)); }) },
  ]);
}

// ------------------------------------------------------------ player de áudio (botão, onda, tempo e velocidade)
const BARRAS = 36;
let audioTocando = null;
const ondas = new Map(); // url -> { alturas (0..1), duracao }, para não decodificar de novo
const mmss = (s) => !Number.isFinite(s) ? '0:00' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
async function calcularOnda(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(buf);
  const d = audio.getChannelData(0), passo = Math.max(1, Math.floor(d.length / BARRAS));
  const picos = [];
  for (let b = 0; b < BARRAS; b++) {
    let m = 0;
    for (let i = b * passo, fim = Math.min(d.length, i + passo); i < fim; i += 16) m = Math.max(m, Math.abs(d[i]));
    picos.push(m);
  }
  const maior = Math.max(...picos, 0.01);
  return { alturas: picos.map((x) => Math.max(0.12, x / maior)), duracao: audio.duration };
}
function playerAudio(url, tam) {
  const w = el('div', 'player-audio');
  const au = new Audio(); au.preload = 'metadata'; au.src = url;
  const btn = el('button', 'tocar'); btn.type = 'button'; btn.setAttribute('aria-label', 'Tocar');
  btn.append(icone('tocar'));
  const onda = el('div', 'onda');
  const barras = [];
  for (let i = 0; i < BARRAS; i++) { const b = el('i'); b.style.height = '30%'; barras.push(b); onda.append(b); }
  const tempo = el('span', 'tempo', '0:00');
  const vel = el('button', 'vel', '1×'); vel.type = 'button'; vel.dataset.dica = 'Velocidade';
  w.append(btn, onda, tempo, vel);
  let dur = 0, raf = 0, feitas = -1;
  const pintar = () => {
    const f = dur ? Math.min(1, au.currentTime / dur) : 0;
    const n = Math.round(f * BARRAS);
    if (n !== feitas) { feitas = n; barras.forEach((b, i) => b.classList.toggle('feita', i < n)); }
    tempo.textContent = au.paused && !au.currentTime ? mmss(dur) : mmss(au.currentTime);
  };
  const laco = () => { pintar(); if (!au.paused) raf = requestAnimationFrame(laco); };
  const iconeBtn = () => { btn.replaceChildren(icone(au.paused ? 'tocar' : 'pausar')); btn.setAttribute('aria-label', au.paused ? 'Tocar' : 'Pausar'); w.classList.toggle('tocando', !au.paused); };
  const usarDuracao = (d) => { if (Number.isFinite(d) && d > 0) { dur = d; pintar(); } };
  au.onloadedmetadata = () => {
    usarDuracao(au.duration);
    // áudio gravado pelo app não diz a duração no arquivo: pula para o fim para descobrir e volta
    if (au.duration === Infinity) { au.ontimeupdate = () => { au.ontimeupdate = null; usarDuracao(au.duration); au.currentTime = 0; }; au.currentTime = 1e101; }
  };
  const aplicarOnda = (o) => { o.alturas.forEach((h, i) => { barras[i].style.height = Math.round(h * 100) + '%'; }); if (!dur) usarDuracao(o.duracao); };
  if (ondas.has(url)) aplicarOnda(ondas.get(url));
  else if ((tam || 0) < 8 * 1024 * 1024) calcularOnda(url).then((o) => { ondas.set(url, o); aplicarOnda(o); }).catch(() => {});
  au.onplay = () => { if (audioTocando && audioTocando !== au) audioTocando.pause(); audioTocando = au; iconeBtn(); cancelAnimationFrame(raf); laco(); };
  au.onpause = () => { iconeBtn(); cancelAnimationFrame(raf); pintar(); };
  au.onended = () => {
    au.currentTime = 0; iconeBtn(); pintar();
    // como no celular: o áudio logo abaixo (a próxima mensagem) toca em seguida, na mesma velocidade
    let x = w.closest('.msg')?.nextElementSibling;
    while (x && !x.matches('.msg')) x = x.nextElementSibling; // pula a linha do dia e a de novas
    const prox = x?.querySelector('.player-audio');
    if (prox?._au && prox._au.paused && !prox._au.currentTime) { prox._velocidade?.(au.playbackRate); prox._au.play().catch(() => {}); }
  };
  btn.onclick = (e) => { e.stopPropagation(); if (au.paused) au.play().catch(() => {}); else au.pause(); };
  const velocidades = [1, 1.5, 2];
  w._au = au;
  w._velocidade = (v) => { if (!velocidades.includes(v)) return; au.playbackRate = v; vel.textContent = String(v).replace('.', ',') + '×'; };
  vel.onclick = (e) => { e.stopPropagation(); const v = velocidades[(velocidades.indexOf(au.playbackRate) + 1) % velocidades.length]; au.playbackRate = v; vel.textContent = String(v).replace('.', ',') + '×'; };
  // clicar ou arrastar na onda muda o ponto
  const irPara = (e) => { if (!dur) return; const r = onda.getBoundingClientRect(); au.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * dur; pintar(); };
  onda.onpointerdown = (e) => { e.stopPropagation(); onda.setPointerCapture(e.pointerId); irPara(e); onda.onpointermove = irPara; };
  onda.onpointerup = onda.onpointercancel = onda.onlostpointercapture = () => { onda.onpointermove = null; };
  return w;
}

function baixarSePequeno(m) {
  const t = m.anexo.mime.split('/')[0];
  if (!m.anexo.doc && m.anexo.tam <= AUTO_BAIXAR && ['image', 'video', 'audio'].includes(t)) baixarAnexo(m);
}
async function baixarAnexo(m) {
  const a = m.anexo;
  if (st.baixando.has(a.nome) && !st.baixando.get(a.nome).erro) return;
  // de quem mandou; se não estiver, de quem passou o histórico
  const conv = document.querySelector(`.msg[data-id="${CSS.escape(m.id)}"]`)?.closest('.conversa')?._conv || '';
  const daSala = conv.startsWith('s:') ? destinatarios(conv).filter((p) => !p.teste).map((p) => p.id) : [];
  const fontes = [...new Set([m.de, m.fonte, ...daSala])].map((x) => st.presenca.get(x)).filter((p) => p?.porta).slice(0, 8);
  if (!fontes.length) { st.baixando.set(a.nome, { feito: 0, total: a.tam, erro: 'Ninguém com o arquivo online' }); bump(); return; }
  st.baixando.set(a.nome, { feito: 0, total: a.tam });
  bump();
  for (const p of fontes) {
    try {
      // o tamanho que veio na mensagem (assinado) é o teto: ninguém manda 200 MB dizendo que era 1 KB
      const t = await invoke('anexo_baixar', { ip: p.ip, porta: p.porta, nome: a.nome, maximo: a.tam > 0 ? Math.ceil(a.tam * 1.05) + 65536 : undefined });
      temAnexo.set(a.nome, t); st.baixando.delete(a.nome); bump();
      return;
    } catch (e) { registrar('aviso', 'baixar anexo: ' + e); }
  }
  st.baixando.set(a.nome, { feito: 0, total: a.tam, erro: 'Ninguém com o arquivo online' });
  bump();
}
function bump() { st.baixandoVersao = (st.baixandoVersao || 0) + 1; renderConversas(); }
listen('anexo-prog', (e) => {
  const { nome, feito, total } = e.payload || {};
  const b = st.baixando.get(nome);
  if (b) { b.feito = feito; b.total = total; bump(); }
});

/** Foto -> WebP (até 2560 px, qualidade 85): costuma ficar 3 a 10 vezes menor. Só usa se ficou menor mesmo. */
async function paraWebp(f) {
  if (!/^image\/(jpeg|png|bmp|webp)$/.test(f.type)) return null;
  try {
    const bmp = await createImageBitmap(f);
    const e = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * e)), h = Math.max(1, Math.round(bmp.height * e));
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const b = await c.convertToBlob({ type: 'image/webp', quality: 0.85 });
    if (!b || b.size >= f.size) return null;
    return new File([b], (f.name || 'imagem').replace(/\.[a-z0-9]{1,8}$/i, '') + '.webp', { type: 'image/webp' });
  } catch { return null; }
}

/** Nome de quem não tem nome (imagem colada, GIF sem título): "Imagem 2026-12-16 14.29.05.webp", como as capturas do Windows. */
const NOME_GENERICO = /^(image|imagem|img|blob|clipboard|gif|arquivo)?$/i;
function nomeComData(prefixo, ext) {
  const d = new Date(), z = (n) => String(n).padStart(2, '0');
  return `${prefixo} ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}.${ext}`;
}
/** Texto que vira nome de arquivo do Windows (sem < > : " / \ | ? *), curto. */
const nomeDeArquivo = (t) => String(t || '').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[. ]+$/, '');
async function mandarArquivo(id, f, mime, op = {}) {
  if (!f) return false;
  if (!op.doc && !mime) { const w = await paraWebp(f); if (w) f = w; }
  // colada da área de transferência vem como "image.png": ganha a data no nome
  const base = (f.name || '').replace(/\.[a-z0-9]{1,8}$/i, '').trim();
  if (NOME_GENERICO.test(base)) {
    const ext = ((f.name || '').match(/\.([a-z0-9]{1,8})$/i)?.[1] || (mime || f.type).split('/')[1]?.split(';')[0] || 'bin').toLowerCase();
    f = new File([f], nomeComData(f.type === 'image/gif' ? 'GIF' : /^image\//.test(f.type) ? 'Imagem' : 'Arquivo', ext), { type: f.type });
  }
  if (f.size > MAX_ARQUIVO) { aviso('Arquivo grande demais (máximo 200 MB).', true); return false; }
  try {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const ext = ((f.name || '').match(/\.([a-z0-9]{1,8})$/i)?.[1] || (mime || f.type).split('/')[1]?.split(';')[0] || '').toLowerCase();
    const nome = await invoke('anexo_gravar', bytes, { headers: { 'x-ext': ext } });
    temAnexo.set(nome, f.size);
    await enviarMsg(id, op.txt || '', { nome, original: f.name || 'arquivo', tam: f.size, mime: mime || f.type || 'application/octet-stream', ...(op.doc ? { doc: true } : {}), ...(op.gif ? { gif: true } : {}) }, { ...(op.resp ? { resp: op.resp } : {}), ...(op.gal ? { gal: op.gal } : {}) });
    return true;
  } catch (e) { aviso('Não foi possível enviar o arquivo.', true); registrar('erro', 'anexo: ' + e); return false; }
}

// ------------------------------------------------------------ áudio
/** Barrinhas do volume do microfone, da direita para a esquerda, só enquanto grava (~30 qps; para junto com a gravação). */
function desenharOndaAoVivo(cv, stream) {
  let ctx, an, raf = 0, ultimo = 0;
  try { ctx = new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an); } catch { return () => {}; }
  const dados = new Float32Array(an.fftSize), barras = [];
  const g = cv.getContext('2d');
  const cor = getComputedStyle(cv).color || '#888';
  const passo = (t) => {
    raf = requestAnimationFrame(passo);
    if (t - ultimo < 33) return;
    ultimo = t;
    const dpr = devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    an.getFloatTimeDomainData(dados);
    let soma = 0; for (const x of dados) soma += x * x;
    barras.push(Math.min(1, Math.sqrt(soma / dados.length) * 5));
    const larg = 3 * dpr, vao = 2 * dpr, cabem = Math.floor(w / (larg + vao));
    if (barras.length > cabem) barras.splice(0, barras.length - cabem);
    g.clearRect(0, 0, w, h);
    g.fillStyle = cor;
    barras.forEach((v, i) => {
      const bh = Math.max(2 * dpr, v * (h - 2 * dpr));
      const x = w - (barras.length - i) * (larg + vao);
      g.globalAlpha = 0.35 + 0.65 * (i / barras.length);
      g.beginPath(); g.roundRect(x, (h - bh) / 2, larg, bh, larg / 2); g.fill();
    });
  };
  raf = requestAnimationFrame(passo);
  return () => { cancelAnimationFrame(raf); ctx.close().catch(() => {}); };
}
async function gravarAudio(box) {
  if (box._gravador) return;
  box._gravador = 'abrindo'; // dois cliques rápidos não abrem dois gravadores
  const conv = box._conv; // o áudio vai para quem estava aberto quando começou a gravar
  let stream;
  try { stream = await abrirMicBruto(); } catch { box._gravador = null; aviso('Não foi possível usar o microfone.', true); return; }
  const tipo = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
  const rec = new MediaRecorder(stream, { mimeType: tipo, audioBitsPerSecond: 48000 });
  const partes = [];
  rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
  const inicio = Date.now();
  box._gravador = rec;
  const g = box._grava;
  const cancelar = botaoIcone('fechar', 'Cancelar');
  const tempo = el('span', 'tempo', '0:00');
  const ponto = el('span', 'ponto-gravando');
  const parar = botaoIcone('enviar', 'Enviar áudio');
  // a onda do que está sendo gravado, ao vivo, no espaço entre o tempo e o enviar (antes era um vão vazio)
  const onda = el('canvas', 'onda-gravando');
  g.replaceChildren(cancelar, ponto, tempo, onda, parar);
  g.classList.remove('oculto'); box._esc.classList.add('oculto');
  const relogio = setInterval(() => {
    // fechou o painel ou trocou de conversa: cancela (o microfone ficava aberto e o áudio ia sozinho em 5 min)
    if (!g.isConnected || !g.offsetParent || box._conv !== conv) { fim(false); return; }
    const s = Math.floor((Date.now() - inicio) / 1000); tempo.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s >= 300) parar.click();
  }, 250);
  const pararOnda = desenharOndaAoVivo(onda, stream);
  let parado = false;
  const fim = (mandar) => {
    if (parado) return; // cancelar e enviar quase juntos: vale o primeiro
    parado = true;
    clearInterval(relogio);
    pararOnda();
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      box._gravador = null;
      g.classList.add('oculto'); box._esc.classList.remove('oculto');
      if (mandar && Date.now() - inicio > 700) {
        const blob = new Blob(partes, { type: 'audio/webm' });
        mandarArquivo(conv, new File([blob], 'áudio.webm', { type: 'audio/webm' }), 'audio/webm');
      }
    };
    rec.stop();
  };
  cancelar.onclick = () => fim(false);
  parar.onclick = () => fim(true);
  rec.start(250);
}

// ------------------------------------------------------------ ligar
function ligarConversa() {
  $('btn-envelope').onclick = () => { eu.conversasVisiveis = eu.conversasVisiveis === false; salvarEmBreve(); renderConversas(); };
  $('btn-conversa').onclick = () => {
    eu.conversaAberta = !eu.conversaAberta;
    salvarEmBreve();
    renderConversas();
    if (eu.conversaAberta && janelaAtiva()) marcarVistas(convVisivel());
  };
  $('btn-dm-fechar').replaceChildren(icone('fechar'));
  $('btn-dm-fechar').onclick = fecharDm;
  $('btn-dm-buscar').replaceChildren(icone('lupa'));
  $('btn-dm-buscar').onclick = () => { const c = convVisivel(); if (c) abrirBuscaConversa(c, $('btn-dm-buscar')); };
  $('btn-sala-buscar').replaceChildren(icone('lupa'));
  $('btn-sala-buscar').onclick = () => { const c = convDaSala(); if (c) abrirBuscaConversa(c, $('btn-sala-buscar')); };
  $('btn-dm-midias').replaceChildren(icone('imagem'));
  $('btn-sala-midias').replaceChildren(icone('imagem'));
  $('btn-sala-midias').onclick = () => { const c = convDaSala(); if (c) abrirMidias(c); };
  $('btn-dm-midias').onclick = () => { const c = convVisivel(); if (c) abrirMidias(c); };
  $('btn-dm-chamar').onclick = () => {
    if (st.verSala) { entrarSala(st.verSala.id, st.verSala.nome); return; }
    const p = st.presenca.get(st.dm); if (p) chamar(p);
  };
  carregarPendentes().catch(() => {});
}

/** Mensagens que chegam pela porta TCP (chamado por aoReceberSinal). Devolve true se era da conversa. */
function tratarSinalConversa(m, ip) {
  switch (m.tipo) {
    case 'msg': receberMsgs(m, ip); return true;
    case 'msg-ok': receberRecibo(m, 'entr').catch(erroPacote); return true;
    case 'msg-visto': receberRecibo(m, 'vist').catch(erroPacote); return true;
    case 'hist-pedir': responderHistorico(m, ip); return true;
    case 'hist': receberHistorico(m); return true;
    case 'digitando': receberDigitando(m); return true;
    case 'msg-mudar': receberMudanca(m).catch(erroPacote); return true;
    case 'msg-reagir': receberReacao(m).catch(erroPacote); return true;
    case 'msg-fixar': receberFixar(m).catch(erroPacote); return true;
    case 'cutucar': receberCutucada(m); return true;
    case 'grupo': if (!st.presenca.get(m.de)?.teste || souCopiaTeste()) aceitarGrupo(m.grupoId, m.grupo, m.de); return true;
    case 'chave-gif': receberChaveGif(m); return true;
  }
  return false;
}

function renderDigitando() {
  for (const box of [$('conversa-sala'), $('conversa-dm')]) {
    if (!box._dig) continue;
    const mapa = digitando.get(box._conv);
    const agora = Date.now();
    const nomes = mapa ? [...mapa].filter(([, ate]) => ate > agora).map(([id]) => st.presenca.get(id)?.nome).filter(Boolean) : [];
    const txt = !nomes.length ? '' : nomes.length === 1 ? `${nomes[0]} está digitando` : `${nomes.slice(0, 2).join(' e ')} estão digitando`;
    if (box._dig.dataset.txt === txt) continue;
    box._dig.dataset.txt = txt;
    // três pontinhos que andam (só existem enquanto alguém digita)
    box._dig.replaceChildren(...(txt ? [el('span', '', txt), el('span', 'pontos', '')] : []));
    box._dig.querySelector('.pontos')?.append(el('i'), el('i'), el('i'));
  }
  // na lista de conversas: "digitando…" no lugar da última mensagem
  const agora = Date.now();
  for (const item of document.querySelectorAll('#lista-conversas .conv-item')) {
    const ult = item.querySelector('.ultima');
    if (!ult) continue;
    const mp = digitando.get(convDm(item.dataset.id)), ate = mp ? Math.max(0, ...mp.values()) : 0; // em grupo, qualquer um digitando
    const sim = ate > agora;
    // guarda os nós (recibo, "Rascunho:") e não só o texto, para voltar como estava
    if (sim && !ult.classList.contains('digitando-lista')) { ult._antes = [...ult.childNodes]; ult.textContent = eu.idioma === 'en' ? 'typing…' : 'digitando…'; ult.classList.add('digitando-lista'); }
    else if (!sim && ult.classList.contains('digitando-lista')) { ult.replaceChildren(...(ult._antes || [])); ult.classList.remove('digitando-lista'); }
  }
}

// Botão de emoji: ao passar o mouse, o rostinho troca por outro (sorteado) com um pulinho e fica assim até o próximo.
{
  const ROSTOS = ['emoji', 'rostoRiso', 'rostoPisca', 'rostoLingua', 'rostoUau', 'rostoLegal', 'rostoAmor'];
  document.addEventListener('mouseover', (e) => {
    const b = e.target.closest?.('button');
    if (!b || (e.relatedTarget && b.contains(e.relatedTarget))) return;
    const s = b.querySelector('svg[data-ic="emoji"], svg[data-ic^="rosto"]');
    if (!s) return;
    const outros = ROSTOS.filter((r) => r !== s.dataset.ic);
    const novo = outros[Math.floor(Math.random() * outros.length)];
    s.innerHTML = ICONES[novo]; s.dataset.ic = novo;
    UI.animar(s, [{ transform: 'scale(.75) rotate(-12deg)' }, { transform: 'scale(1.15) rotate(6deg)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  });
}

// ------------------------------------------------------------ grupos nas conversas
// Sem servidor: o grupo é só um id, um nome e a lista de quem é dele. Cada mensagem vai para cada pessoa do grupo
// (como na privada) e leva junto o nome e a lista, então quem estava offline fica sabendo do grupo quando chegar.
Object.assign(ICONES, {
  pessoas: '<circle class="d" cx="9" cy="7.5" r="3.8"/><circle cx="9" cy="7.5" r="3.8"/><path class="d" d="M2 20.5c0-3.6 3.1-6 7-6s7 2.4 7 6Z"/><path d="M2 20.5c0-3.6 3.1-6 7-6s7 2.4 7 6Z"/><path d="M15.5 4a3.8 3.8 0 0 1 0 7M18.5 14.8c2 .8 3.5 2.9 3.5 5.7"/>',
  grupoMais: '<circle class="d" cx="9.5" cy="7.5" r="3.8"/><circle cx="9.5" cy="7.5" r="3.8"/><path class="d" d="M2.5 20c0-3.6 3.1-6 7-6s7 2.4 7 6Z"/><path d="M2.5 20c0-3.6 3.1-6 7-6 1.4 0 2.7.3 3.8.9"/><path d="M19 13.5v6M16 16.5h6"/>',
  saida: '<path class="d" d="M12.5 3.5H6A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5h6.5Z"/><path d="M12.5 3.5H6A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5h6.5Z"/><path d="M16 8l4 4-4 4M20 12h-9"/>',
});
$('btn-novo-grupo').append(icone('grupoMais'));
$('btn-novo-grupo').onclick = () => abrirGrupoConversa();
/** Marcar tudo como lido (Shift+Esc, ou botão direito em Conversas): privadas, grupos e canais com mensagem nova. */
async function marcarTudoLido() {
  const ids = [...Object.entries(eu.dms).filter(([, d]) => d.nl).map(([k]) => convDm(k)), ...[...(st.naoLidasSala || [])].filter(([, n]) => n > 0).map(([k]) => k)];
  if (!ids.length) return aviso('Nada para marcar.');
  for (const id of ids) { try { await carregarConv(id); marcarVistas(id); } catch {} }
  for (const d of Object.values(eu.dms)) if (d.nl) d.nl = 0; // conversa que não abriu (sem histórico aqui)
  st.naoLidasSala?.clear(); st.mencoesSala?.clear();
  salvarEmBreve(); renderConversas();
  aviso('Tudo marcado como lido.', 'ok');
}
/** Botão direito no servidor: os canais dele (os que estão à vista) ficam lidos. */
async function marcarSrvLido(srv) {
  const v = st.srv; st.srv = srv;
  let ids;
  try { ids = new Set([...salasVisiveis().map((x) => 's:' + x.id), ...(st.sala && srv === (st.salaSrv || 'geral') ? ['s:' + st.sala] : [])]); } finally { st.srv = v; }
  const lidas = [...(st.naoLidasSala || [])].filter(([k, n]) => n > 0 && ids.has(k)).map(([k]) => k);
  for (const id of lidas) { try { await carregarConv(id); marcarVistas(id); } catch {} st.naoLidasSala.delete(id); st.mencoesSala?.delete(id); }
  renderConversas(); render();
}
$('topo-conversas').oncontextmenu = (e) => {
  e.preventDefault();
  UI.abrirMenu({ x: e.clientX, y: e.clientY }, [{ texto: 'Marcar tudo como lido', icone: icone('checks'), dica: 'Shift+Esc', acao: marcarTudoLido }]);
};
const MAX_GRUPO = 16;
const idGrupoValido = (g) => typeof g === 'string' && /^[a-z0-9-]{8,40}$/.test(g);
function membrosValidos(l, min = 2) {
  if (!Array.isArray(l)) return null;
  const mb = [...new Set(l.filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 64))].slice(0, MAX_GRUPO);
  return mb.length >= min ? mb : null;
}
/** Chegou um grupo (mensagem ou aviso): cria ou atualiza, se eu e quem mandou formos dele. */
function aceitarGrupo(gid, meta, de) {
  if (!idGrupoValido(gid) || !meta || typeof meta !== 'object') return;
  const k = 'g:' + gid, mb = membrosValidos(meta.membros, eu.dms['g:' + gid] ? 1 : 2), nome = texto(meta.nome, 32).trim();
  if (!mb || !nome || !(mb.includes(de) || eu.dms[k]?.membros.includes(de))) return; // quem saiu avisa que saiu
  if ((eu.gruposSaidos || []).includes(gid)) return; // saí: não volto sozinho
  const g = eu.dms[k];
  if (g) {
    if (!g.membros.includes(de)) return; // só quem é do grupo muda o grupo
    if (!mb.includes(eu.id)) { delete eu.dms[k]; if (st.dm === k) fecharDm(); salvarEmBreve(); renderConversas(); return; } // me tiraram
    if (g.nome === nome && g.membros.join() === mb.join()) return;
    g.nome = nome; g.membros = mb;
  } else {
    if (!mb.includes(eu.id)) return;
    eu.dms[k] = { nome, cor: '#3b8fe0', ts: Date.now(), previa: '', nl: 0, pend: false, membros: mb };
  }
  salvarEmBreve(); renderConversas();
}
function avisarGrupo(k) {
  const g = eu.dms[k];
  for (const x of g.membros) { const p = x !== eu.id && st.presenca.get(x); if (p?.porta) enviarDireto(p.ip, p.porta, { tipo: 'grupo', grupoId: k.slice(2), grupo: { nome: g.nome, membros: g.membros } }); }
}
/** Ícone do grupo: as iniciais das duas primeiras pessoas, uma sobre a outra. */
function avatarGrupo(g, tam) {
  const box = el('span', 'av-grupo av-' + tam);
  const pessoas = (g.membros || []).filter((x) => x !== eu.id).slice(0, 2);
  for (const x of pessoas) {
    const p = st.presenca.get(x) || { id: x, ...eu.conhecidos[x] };
    box.append(avatar({ id: x, nome: p.nome || '?', cor: p.cor, fotoId: p.fotoId }, 'p'));
  }
  if (pessoas.length < 2) box.replaceChildren(icone('pessoas')); // só mais uma pessoa: o ícone diz que é grupo
  return box;
}
/** Novo grupo, ou mudar nome e pessoas de um que já existe. */
function abrirGrupoConversa(k) {
  const d = $('dlg-novo-grupo'), g = k && eu.dms[k];
  $('ng-titulo').textContent = g ? 'Editar grupo' : 'Novo grupo';
  $('ng-ok').textContent = g ? 'Salvar' : 'Criar';
  $('ng-nome').value = g?.nome || '';
  const marcados = new Set(g?.membros || []);
  const gente = new Map();
  for (const p of st.presenca.values()) if (p.id !== eu.id && (!p.teste || souCopiaTeste())) gente.set(p.id, p);
  for (const [x, c] of Object.entries(eu.conhecidos)) if (!gente.has(x) && x !== eu.id) gente.set(x, { id: x, ...c });
  for (const x of marcados) if (x !== eu.id && !gente.has(x)) gente.set(x, { id: x });
  const lista = [...gente.values()].filter((p) => p.nome || marcados.has(p.id)).map((p) => (p.nome ? p : { ...p, nome: 'Sem nome' })).sort((a, b) => a.nome.localeCompare(b.nome));
  $('ng-pessoas').replaceChildren(...lista.map((p) => {
    const l = el('label', 'grupo-pessoa');
    const cx = el('input'); cx.type = 'checkbox'; cx.value = p.id; cx.checked = marcados.has(p.id);
    l.append(cx, avatar(p, 'p'), el('span', '', p.nome));
    return l;
  }));
  const validar = () => { $('ng-ok').disabled = !$('ng-nome').value.trim() || !$('ng-pessoas').querySelector('input:checked'); };
  $('ng-nome').oninput = validar; $('ng-pessoas').onchange = validar; validar();
  d.addEventListener('close', () => {
    if (d.returnValue !== 'sim') return;
    const nome = $('ng-nome').value.trim().slice(0, 32);
    const mb = [eu.id, ...[...$('ng-pessoas').querySelectorAll('input:checked')].map((c) => c.value)].slice(0, MAX_GRUPO);
    if (!nome || mb.length < 2) return;
    let chave = k;
    if (g) {
      const saiu = g.membros.filter((x) => !mb.includes(x));
      g.nome = nome; g.membros = mb;
      // quem saiu também fica sabendo (para o grupo sumir de lá)
      for (const x of saiu) { const p = st.presenca.get(x); if (p?.porta) enviarDireto(p.ip, p.porta, { tipo: 'grupo', grupoId: k.slice(2), grupo: { nome, membros: mb } }); }
    } else {
      chave = 'g:' + crypto.randomUUID();
      eu.dms[chave] = { nome, cor: '#3b8fe0', ts: Date.now(), previa: '', nl: 0, pend: false, membros: mb };
    }
    salvarEmBreve(); avisarGrupo(chave); abrirDm(chave);
  }, { once: true });
  d.returnValue = '';
  d.showModal();
  $('ng-nome').focus();
}
async function sairDoGrupo(k) {
  const g = eu.dms[k];
  if (!g || !(await confirmar(`Sair de ${g.nome}?`, 'As mensagens ficam só neste PC.', 'Sair'))) return;
  g.membros = g.membros.filter((x) => x !== eu.id);
  for (const x of g.membros) { const p = st.presenca.get(x); if (p?.porta) enviarDireto(p.ip, p.porta, { tipo: 'grupo', grupoId: k.slice(2), grupo: { nome: g.nome, membros: g.membros } }); }
  eu.gruposSaidos = [...(eu.gruposSaidos || []), k.slice(2)].slice(-50);
  delete eu.dms[k];
  if (st.dm === k) fecharDm();
  salvarEmBreve(); renderConversas();
}
/** Item "Marcar como lida" do botão direito na lista de Conversas (só com não lidas). Avisa quem mandou, como abrir a conversa. */
function itemMarcarLida(pessoa) {
  const d = eu.dms[pessoa];
  if (!d) return null;
  if (!d.nl) {
    // marcar como não lida: volta o contador para 1 (some quando abrir a conversa de novo)
    if (convVisivel() === convDm(pessoa)) return null;
    return { texto: 'Marcar como não lida', icone: icone('balao'), acao: () => { d.nl = 1; salvarEmBreve(); renderConversas(); atualizarAvisos(); } };
  }
  return { texto: 'Marcar como lida', icone: icone('checks'), acao: () => carregarConv(convDm(pessoa)).then(() => marcarVistas(convDm(pessoa))).catch(() => {}) };
}
function menuGrupo(pos, k) {
  const id = k;
  UI.abrirMenu(pos, [{ texto: 'Abrir', icone: icone('balao'), acao: () => abrirDm(k) }, itemMarcarLida(k), itemFixarConv(k),
    { texto: 'Editar grupo', icone: icone('lapis'), acao: () => abrirGrupoConversa(k) },
    itemSilenciar(id),
    { texto: 'Limpar conversa', icone: icone('lixo'), acao: () => limparConversa(id) },
    '-', { texto: 'Sair do grupo', icone: icone('saida'), perigo: true, acao: () => sairDoGrupo(k) }]);
}

// ------------------------------------------------------------ histórico (mensagens antigas guardadas em arquivos à parte)
/** Leva mensagens antigas da conversa para o arquivo de histórico mais novo (abre outro quando ele enche). */
function arquivar(c, lista) {
  c.msgs.splice(c.velhas || 0, lista.length); // (as velhas, vindas do histórico, ficam no começo e não saem)
  c.arquivando = Promise.resolve(c.arquivando).then(async () => {
    let n = c.arq || 1;
    const nome = (k) => c.id + '-arq' + k;
    let atual = [], t;
    // sem conseguir ler o arquivo (preso pelo antivírus, por exemplo), não grava por cima dele: as mensagens voltam para a conversa
    for (let i = 0; ; i++) {
      try { t = await invoke('conversa_ler', { conv: nome(n) }); break; }
      catch (e) {
        if (i < 2) { await new Promise((r) => setTimeout(r, 700)); continue; }
        // volta para a conversa sem arquivar de novo agora (juntar arquivaria e cairia aqui sem parar)
        const ids = new Set(c.msgs.map((m) => m.id));
        const voltam = lista.filter((m) => !ids.has(m.id));
        c.msgs.splice(c.velhas || 0, 0, ...voltam); c.versao++;
        c.presas = Math.max(0, c.msgs.length - (c.velhas || 0) - MAX_MSGS); // até o histórico gravar, a conversa guarda também estas (senão sumiriam do arquivo dela)
        throw e;
      }
    }
    try { const d = JSON.parse(t || '{}'); atual = Array.isArray(d.msgs) ? d.msgs : []; } catch { n++; atual = []; } // estragado: começa outro arquivo
    const ja = new Set(atual.map((m) => m.id));
    const novas = lista.filter((m) => !ja.has(m.id));
    if (atual.length + novas.length > POR_ARQUIVO && atual.length) { n++; atual = []; }
    atual = [...atual, ...novas].sort((a, b) => a.ts - b.ts);
    await invoke('conversa_gravar', { conv: nome(n), conteudo: JSON.stringify({ msgs: atual }) });
    c.arq = n; c.presas = 0;
  }).catch((e) => registrar('erro', 'histórico: ' + e));
}
/** Carrega o próximo arquivo de histórico (do mais novo para o mais velho) para o começo da conversa. */
async function carregarHistorico(c) {
  c.lendoArq = true;
  try {
    await c.arquivando;
    const n = c.arq - c.arqLidos;
    if (n < 1) return false;
    const d = JSON.parse((await invoke('conversa_ler', { conv: c.id + '-arq' + n })) || '{}');
    const lista = (Array.isArray(d.msgs) ? d.msgs : []).map(msgValida).filter(Boolean).filter((m) => !c.ocultas.has(m.id) && m.ts > c.limpoAte);
    const ids = new Set(c.msgs.map((m) => m.id));
    const novas = lista.filter((m) => !ids.has(m.id));
    for (const m of novas) DO_HISTORICO.add(m);
    const todas = [...novas, ...c.msgs].sort((a, b) => a.ts - b.ts);
    c.msgs = [...todas.filter((m) => DO_HISTORICO.has(m)), ...todas.filter((m) => !DO_HISTORICO.has(m))];
    c.velhas = (c.velhas || 0) + novas.length;
    c.arqLidos++;
    c.versao++;
    return true;
  } catch (e) { registrar('aviso', 'ler histórico: ' + e); return false; } finally { c.lendoArq = false; }
}

/** GIF na conversa: fora da tela fica parado (escondido, sem ser redesenhado), e só mexe quando aparece. */
const vigiaGifs = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver((itens) => { for (const it of itens) { if (!it.target.isConnected) { vigiaGifs.unobserve(it.target); gifsVigiados.delete(it.target); continue; } it.target.classList.toggle('gif-fora', !it.isIntersecting); } }, { rootMargin: '120px 0px' })
  : null;
const gifsVigiados = new Set();
function vigiarGif(img) {
  if (!vigiaGifs) return;
  if (gifsVigiados.size > 150) for (const x of gifsVigiados) if (!x.isConnected) { vigiaGifs.unobserve(x); gifsVigiados.delete(x); } // conversa trocada: solta os que saíram
  img.classList.add('gif-fora'); vigiaGifs.observe(img); gifsVigiados.add(img);
}
