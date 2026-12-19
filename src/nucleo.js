'use strict';
// Núcleo: constantes, estado do app (eu/st), registro de eventos e funções pequenas usadas por todos.

// Sala: interface + WebRTC.
// Modelo: cada pessoa anuncia por UDP em que sala está. Todo mundo que está na mesma sala
// se conecta com todo mundo (malha P2P). Não existe "dono" da sala: ela continua viva
// enquanto houver alguém dentro, mesmo que quem criou saia.

const T = window.__TAURI__;
const invoke = T.core.invoke;
const listen = T.event.listen;

const $ = (id) => document.getElementById(id);
function el(tag, cls, texto) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (texto != null) e.textContent = texto; // nunca innerHTML com dado de outra pessoa
  return e;
}

const CANAIS_FIXOS = [
  { id: 'chat-1', nome: 'Chat 1' },
  { id: 'chat-2', nome: 'Chat 2' },
  { id: 'chat-3', nome: 'Chat 3' },
];
// nome do grupo (como o nome de um servidor). Qualquer um muda; a mudança mais recente vale para todos.
const GRUPO_PADRAO = 'Geral';

// Ícones (traço simples, estilo Lucide). Conteúdo fixo, nunca vem de outra pessoa.
const ICONES = {
  semSinal: '<path d="M5 19.5v-3"/><path opacity=".35" d="M10 19.5v-7M15 19.5v-11M20 19.5v-15"/>',
  mic: '<rect class="d" x="8.5" y="2.5" width="7" height="12" rx="3.5"/><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M18.5 11a6.5 6.5 0 0 1-13 0M12 17.5V21M9 21h6"/>',
  micOff: '<rect class="d" x="8.5" y="2.5" width="7" height="12" rx="3.5"/><rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M18.5 11a6.5 6.5 0 0 1-13 0M12 17.5V21M9 21h6"/><path d="M3 3l18 18"/>',
  fone: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect class="d" x="3" y="13.5" width="5" height="7" rx="2.2"/><rect class="d" x="16" y="13.5" width="5" height="7" rx="2.2"/><rect x="3" y="13.5" width="5" height="7" rx="2.2"/><rect x="16" y="13.5" width="5" height="7" rx="2.2"/>',
  foneOff: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect class="d" x="3" y="13.5" width="5" height="7" rx="2.2"/><rect class="d" x="16" y="13.5" width="5" height="7" rx="2.2"/><rect x="3" y="13.5" width="5" height="7" rx="2.2"/><rect x="16" y="13.5" width="5" height="7" rx="2.2"/><path d="M3 3l18 18"/>',
  tela: '<rect class="d" x="2.5" y="4" width="19" height="12.5" rx="2.5"/><rect x="2.5" y="4" width="19" height="12.5" rx="2.5"/><path d="M9 20.5h6M12 16.5v4"/>',
  telaParar: '<rect class="d" x="2.5" y="4" width="19" height="12.5" rx="2.5"/><rect x="2.5" y="4" width="19" height="12.5" rx="2.5"/><path d="M9 20.5h6M12 16.5v4"/><rect x="9.6" y="7.85" width="4.8" height="4.8" rx="1.1" fill="currentColor" stroke="none"/>',
  telaVivo: '<rect class="d" x="2.5" y="4" width="19" height="12.5" rx="2.5"/><rect x="2.5" y="4" width="19" height="12.5" rx="2.5"/><path d="M9 20.5h6M12 16.5v4"/><circle cx="12" cy="10.25" r="2.4" fill="currentColor" stroke="none"/>',
  sair: '<g transform="rotate(135 12 12)"><path class="d" d="M6.3 3.6c.9-.6 2.1-.3 2.6.6l1.5 2.6c.4.7.3 1.6-.3 2.2l-1.1 1c.9 1.9 2.5 3.5 4.4 4.4l1-1.1c.6-.6 1.5-.7 2.2-.3l2.6 1.5c.9.5 1.2 1.7.6 2.6l-.8 1.2c-.8 1.2-2.2 1.8-3.6 1.4C10.2 18.3 5.7 13.8 4.3 8.6 3.9 7.2 4.5 5.8 5.7 5Z"/><path d="M6.3 3.6c.9-.6 2.1-.3 2.6.6l1.5 2.6c.4.7.3 1.6-.3 2.2l-1.1 1c.9 1.9 2.5 3.5 4.4 4.4l1-1.1c.6-.6 1.5-.7 2.2-.3l2.6 1.5c.9.5 1.2 1.7.6 2.6l-.8 1.2c-.8 1.2-2.2 1.8-3.6 1.4C10.2 18.3 5.7 13.8 4.3 8.6 3.9 7.2 4.5 5.8 5.7 5Z"/></g>',
  engrenagem: '<path class="d" fill-rule="evenodd" d="M9.78 4.73 L10.05 1.99 L13.95 1.99 L14.22 4.73 A7.6 7.6 0 0 1 15.57 5.29 L17.70 3.54 L20.46 6.30 L18.71 8.43 A7.6 7.6 0 0 1 19.27 9.78 L22.01 10.05 L22.01 13.95 L19.27 14.22 A7.6 7.6 0 0 1 18.71 15.57 L20.46 17.70 L17.70 20.46 L15.57 18.71 A7.6 7.6 0 0 1 14.22 19.27 L13.95 22.01 L10.05 22.01 L9.78 19.27 A7.6 7.6 0 0 1 8.43 18.71 L6.30 20.46 L3.54 17.70 L5.29 15.57 A7.6 7.6 0 0 1 4.73 14.22 L1.99 13.95 L1.99 10.05 L4.73 9.78 A7.6 7.6 0 0 1 5.29 8.43 L3.54 6.30 L6.30 3.54 L8.43 5.29 A7.6 7.6 0 0 1 9.78 4.73Z M15.2 12a3.2 3.2 0 1 0-6.4 0 3.2 3.2 0 1 0 6.4 0Z"/><path d="M9.78 4.73 L10.05 1.99 L13.95 1.99 L14.22 4.73 A7.6 7.6 0 0 1 15.57 5.29 L17.70 3.54 L20.46 6.30 L18.71 8.43 A7.6 7.6 0 0 1 19.27 9.78 L22.01 10.05 L22.01 13.95 L19.27 14.22 A7.6 7.6 0 0 1 18.71 15.57 L20.46 17.70 L17.70 20.46 L15.57 18.71 A7.6 7.6 0 0 1 14.22 19.27 L13.95 22.01 L10.05 22.01 L9.78 19.27 A7.6 7.6 0 0 1 8.43 18.71 L6.30 20.46 L3.54 17.70 L5.29 15.57 A7.6 7.6 0 0 1 4.73 14.22 L1.99 13.95 L1.99 10.05 L4.73 9.78 A7.6 7.6 0 0 1 5.29 8.43 L3.54 6.30 L6.30 3.54 L8.43 5.29 A7.6 7.6 0 0 1 9.78 4.73Z"/><circle cx="12" cy="12" r="3.2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  menos: '<path d="M5 12h14"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="3"/>',
  coroa: '<path class="d" d="M3.5 8.5 8 12.3 12 5.5l4 6.8 4.5-3.8-1.8 9.5H5.3Z"/><path d="M3.5 8.5 8 12.3 12 5.5l4 6.8 4.5-3.8-1.8 9.5H5.3Z"/><path d="M5.5 21h13"/>',
  pessoaMais: '<circle class="d" cx="9.5" cy="7.5" r="3.8"/><circle cx="9.5" cy="7.5" r="3.8"/><path class="d" d="M2.5 20c0-3.6 3.1-6 7-6s7 2.4 7 6Z"/><path d="M2.5 20c0-3.6 3.1-6 7-6 1.4 0 2.7.3 3.8.9"/><path d="M19 13.5v6M16 16.5h6"/>',
  portaSair: '<path class="d" d="M12.5 3.5H6A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5h6.5Z"/><path d="M12.5 3.5H6A1.5 1.5 0 0 0 4.5 5v14A1.5 1.5 0 0 0 6 20.5h6.5Z"/><path d="M16 8l4 4-4 4M20 12h-9"/>',
  alerta: '<path class="d" d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  escudo: '<path class="d" d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z"/><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z"/><path d="m9 12 2 2 4-4"/>',
  lapis: '<path class="d" d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/><path d="M12.5 20.5h8M14.5 5.5l4 4" opacity=".55"/>',
  altoFalante: '<path class="d" d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  somPc: '<path class="d" d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.5a9.5 9.5 0 0 1 0 13"/>',
  somPcOff: '<path class="d" d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M11 5 6.5 8.8H3.5a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h3L11 19Z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  trocarTela: '<rect class="d" x="2.5" y="3.5" width="19" height="12.5" rx="2.5"/><rect x="2.5" y="3.5" width="19" height="12.5" rx="2.5"/><path d="M9 20.5h6M12 16v4.5"/><path d="M9 8h6l-1.8-1.8M15 11.5H9l1.8 1.8"/>',
  pararLive: '<rect class="d" x="2.5" y="3.5" width="19" height="12.5" rx="2.5"/><rect x="2.5" y="3.5" width="19" height="12.5" rx="2.5"/><path d="M9 20.5h6M12 16v4.5"/><rect x="9.5" y="7.25" width="5" height="5" rx="1.2" fill="currentColor" stroke="none"/>',
  pessoa: '<circle class="d" cx="12" cy="8" r="4"/><circle cx="12" cy="8" r="4"/><path class="d" d="M4 20.5a8 8 0 0 1 16 0Z"/><path d="M4 20.5a8 8 0 0 1 16 0Z"/>',
  sons: '<path class="d" d="M9 18.5V5.5l11-2v13"/><path d="M9 18.5V5.5l11-2v13"/><circle class="d" cx="6" cy="18.5" r="3"/><circle cx="6" cy="18.5" r="3"/><circle class="d" cx="17" cy="16.5" r="3"/><circle cx="17" cy="16.5" r="3"/><path d="M9 9.5l11-2" opacity=".55"/>',
  telefone: '<path class="d" d="M6.3 3.6c.9-.6 2.1-.3 2.6.6l1.5 2.6c.4.7.3 1.6-.3 2.2l-1.1 1c.9 1.9 2.5 3.5 4.4 4.4l1-1.1c.6-.6 1.5-.7 2.2-.3l2.6 1.5c.9.5 1.2 1.7.6 2.6l-.8 1.2c-.8 1.2-2.2 1.8-3.6 1.4C10.2 18.3 5.7 13.8 4.3 8.6 3.9 7.2 4.5 5.8 5.7 5Z"/><path d="M6.3 3.6c.9-.6 2.1-.3 2.6.6l1.5 2.6c.4.7.3 1.6-.3 2.2l-1.1 1c.9 1.9 2.5 3.5 4.4 4.4l1-1.1c.6-.6 1.5-.7 2.2-.3l2.6 1.5c.9.5 1.2 1.7.6 2.6l-.8 1.2c-.8 1.2-2.2 1.8-3.6 1.4C10.2 18.3 5.7 13.8 4.3 8.6 3.9 7.2 4.5 5.8 5.7 5Z"/><path d="M15 3.5a6 6 0 0 1 5.5 5.5" opacity=".55"/>',
};
const STATUS = { disp: 'Disponível', aus: 'Ausente', ocup: 'Ocupado', inv: 'Invisível' };
const AUSENTE_MIN = 10; // minutos sem mexer no PC até virar "Ausente" sozinho
const REPO = 'https://github.com/Fekaziroh/rvc-releases';

const TEMAS = [['aero', 'Aero'], ['aqua', 'Aqua'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['grafite', 'Grafite'], ['ceu', 'Céu automático'], ['automatico', 'Automático'], ['cor', 'Cor']];
/** O Céu automático só aparece com o fundo de céu ligado (ou se já for o tema escolhido). */
const temasVisiveis = () => TEMAS.filter(([k]) => k !== 'ceu' || eu.ceu || eu.tema === 'ceu');
const ICONES_APP = [['auto', 'Automático'], ['azul', 'Azul'], ['branco', 'Branco'], ['preto', 'Preto']];
// no automático, o bonequinho combina com o tema
/** O que aparece no meio, fora de sala (cada um liga e desliga em Aparência). */
const MEIO = [['vivo', 'Ao vivo'], ['msgs', 'Mensagens novas'], ['eventos', 'Eventos'], ['chegou', 'Quem chegou']];
function opcoesMeio() {
  if (!eu.meio) { // (antes era um liga/desliga só, "Agora no grupo", e "Sem novidades: relógio / só o fundo")
    const on = eu.agora !== false;
    eu.meio = { vivo: on, msgs: on, eventos: on, chegou: on };
  }
  return eu.meio;
}
const ICONE_DO_TEMA = { aero: 'azul', aqua: 'azul', claro: 'preto', escuro: 'branco', grafite: 'branco', ceu: 'azul', automatico: 'azul', cor: 'azul', pers: 'azul' };
// (os temas que mudam sozinhos usam o ícone da base em uso agora: Aero, Claro ou Escuro)
const iconeAtual = () => (eu.icone === 'auto' ? ICONE_DO_TEMA[document.documentElement.dataset.tema || eu.tema] || 'azul' : eu.icone);
function icone(nome, cls = '', titulo = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'icone-svg ' + cls + (nome.endsWith('Off') ? ' off' : ''));
  s.dataset.ic = nome; // cada ícone tem o seu jeitinho ao passar o mouse (style.css)
  s.innerHTML = ICONES[nome];
  if (nome.endsWith('Off')) s.querySelector('path[d^="M3 3l18 18"]')?.classList.add('risco'); // o risco do "desligado" (pode ser desenhado)
  if (titulo) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'title'); t.textContent = titulo; s.prepend(t); }
  return s;
}
/** Contador (não lidas e afins): quando o número muda, ele rola para cima ou para baixo; quando aparece, dá um pulinho.
 *  chave: qual contador é (o mesmo em cada redesenho). Devolve o elemento, ou null com n = 0. */
const contadoresVistos = new Map();
function contador(chave, n, cls = 'naolidas', txt) {
  const antes = contadoresVistos.get(chave) || 0;
  contadoresVistos.set(chave, n);
  if (!n) return null;
  const s = el('span', cls, txt ?? (n > 99 ? '99+' : String(n)));
  if (performance.now() > 4000 && antes !== n) s.classList.add(!antes ? 'conta-entra' : n > antes ? 'rola-sobe' : 'rola-desce');
  return s;
}
/** Troca um número na tela rolando (sobe se aumentou, desce se diminuiu). */
function rolarNumero(e, n) {
  const t = String(n);
  if (!e || e.textContent === t) return;
  const antes = Number(e.textContent);
  e.textContent = t;
  if (!Number.isFinite(antes) || performance.now() < 4000) return;
  e.classList.remove('rola-sobe', 'rola-desce'); void e.offsetWidth; e.classList.add(n > antes ? 'rola-sobe' : 'rola-desce');
}
/** Estado vazio: bolha de vidro com ícone e uma linha curta. */
function estadoVazio(nomeIcone, texto, cls = '') {
  const v = el('div', 'estado-vazio ' + cls);
  const o = el('span', 'orbe-vazio');
  o.append(icone(nomeIcone));
  // ilustração: bolhinhas subindo em volta da orbe e, nos grandes, uma folha
  const fig = el('span', 'vazio-fig'); fig.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= (cls.includes('pequeno') ? 2 : 4); i++) fig.append(el('i', 'vb vb' + i));
  if (!cls.includes('pequeno')) fig.append(el('i', 'vfolha'));
  const caixa = el('span', 'vazio-caixa'); caixa.append(fig, o);
  v.append(caixa, el('span', '', texto));
  return v;
}
const QUALIDADES = {
  '720': { nome: '720p', w: 1280, h: 720 },
  '1080': { nome: '1080p', w: 1920, h: 1080 },
  '1440': { nome: '1440p', w: 2560, h: 1440 },
  nativa: { nome: 'Nativa', w: null, h: null }, // resolução do monitor/janela escolhida
};
const OPCOES_FPS = [30, 60]; // 90 fica de fora por enquanto (pesa demais para quem assiste)
const CORES = ['#ffc857', '#6fd3a0', '#7aa2ff', '#ff8fab', '#c792ea', '#5ad1e6', '#ff9f5a'];
const EXPIRA_MS = 10000;
const LIMITE_RADMIN = 100;

const eu = {
  id: null, nome: '', cor: CORES[0], amigos: [], mic: '',
  qualidade: '1080', fps: 60, codec: 'h264',
  // 0.4
  tema: 'aero', icone: 'auto', iconeEscolhido: false, calmo: false, inicioFeito: false, foto: null, fotoId: null,
  micVol: 100, sens: -60, ruido: true, eco: true, saida: '',
  grupo: { nome: GRUPO_PADRAO, ts: 0, fotoId: null }, // ts = quando foi mudado (ms); 0 = nunca
  // 0.5
  status: 'disp', grupoFoto: null, sons: true, volSons: 60, sonsDesligados: [], maxFotos: 30, somTecla: 'padrao', semBorda: false, conversasVisiveis: true, coresRecentes: [], corModo: 'fixa', corFixa: '', fecharBandeja: true, avisoBandeja: false, liveUdp: true,
  atualizar: { auto: true, horas: 6, experimentais: false }, ultimaVersao: '',
  // 1.1
  bio: '', tag: null, tags: {}, fala: 'voz', ptt: { vk: 0x56, nome: 'V' }, colunas: { salas: false, meio: false, online: false }, conhecidos: {},
  dms: {}, conversaAberta: true, emojisRecentes: [], tomPele: 0, fundo: 'leve', ceu: false, agora: true, agoraVazio: 'relogio', figurinhas: [], assin: null, vistosPend: {}, gruposSaidos: [], temaPers: null, temasSalvos: null, meio: null, gradNome: null, gradNomeAng: 90, gradNomeEstilo: '', gradPerfil: null, fundoGrad: false, bolhas: true, parados: [], paradosPadrao: false, gradFundo: null, pacoteSom: 'aero', sonsManual: {}, cenario: null, horaDia: true, fundo13: false, servidor: null, servidores: [], srvsFim: [], barraSrvs: [], srvsFixos: [], lapis: null, inicio: null, srvAtual: 'geral', idioma: 'pt', auditoria: [], luzMouse: true, rastro: 'luz', liveAuto: false, atalhoFala: null, corRastro: 'auto', moldura: '', fonteNome: '', nomeContorno: null, nomeSombra: null, sobre: '', pronomes: '', efeitoPerfil: '', notas: {}, banner: null, bannerId: null, placa: false, placaImg: null, placaImgId: null, jogosFixos: [], jogosOcultos: [], amizade: null, codigoGrupo: null, jogos: {}, mostrarAtv: true, redeVirtual: 'radmin', estiloMsg: 'bolhas', caixasPadrao: false, estiloBolha: 'vidro', confirmaLeitura: true, bolhaPers: null, botoes: 'padrao', relogio: true, clima: { ligado: false, cidade: '', lat: null, lon: null }, formato: '', nomesSalas: { ts: 0, nomes: {} }, silenciadas: [], avisarMsgs: true, camera: '', layoutSala: { conversa: 300, telas: 68 },
  // 1.3.1: gravados, mas não voltavam ao abrir o app (só o que está aqui é lido do perfil): a chave do GIPHY sumia a cada atualização
  giphy: null, desde: 0, patenteVista: '', horasLive: 0, pacotes: {}, volSoundboard: 70, conexao: 'auto', codigos: [], vistos6: {}, previaLinks: true, atalhosNum: true, sobrepor: null, fundoCor: null, temaCor: null, molduraCor: null, tocVideo: true, tocVol: 60, atalhos: {},
  // gravados pelo chat e pelas listas (sem estar aqui, sumiam ao reabrir o app)
  rascunhos: {}, lembretes: [], agendadas: [], eventosVou: [], reacRec: [], silAte: {}, avisarOnline: [], statusAte: 0, divSalas: null, volPes: {}, volTela: {},
};
const st = {
  srv: 'geral', salaSrv: undefined, // servidor aberto; servidor da sala em que estou (undefined = Geral)
  canaisFora: new Set(), // canais excluídos nesta sessão (o chat aberto mostra o aviso)
  caiu: new Map(), // id -> quando sumiu sem avisar (sem sinal)
  foraDesde: 0, // eu sem sinal do grupo desde
  rede: { ip: null, porta: null, erro: null, perfil: '' },
  presenca: new Map(),
  bloqueio: new Map(),
  sala: null, salaNome: '', privada: false,
  mudo: false, surdo: false, mic: null, tela: null, previa: null, somPc: false,
  telaMsid: new MediaStream(),
  pares: new Map(),
  midia: new Map(),
  membros: new Map(),
  volumes: {}, volumesTela: {},
  medidores: new Map(), audioCtx: null,
  chamando: null, convite: null,
  fotos: new Map(), fotosPedidas: new Set(),
  micBruto: null, micGraph: null, silencioDesde: null, avisoMic: false,
  versao: '', atualizacao: null,
  ausenteAuto: false, silenciados: new Set(), salaEls: new Map(), pessoaEls: new Map(),
  ultimaBusca: 0, versoes: null, vistaAtual: null, entrouEm: 0,
  dm: null, // conversa privada aberta no meio (id da pessoa)
  verSala: null, // conversa de uma sala aberta no meio sem entrar nela ({ id, nome })
};

/** Status que os outros veem: "Disponível" vira "Ausente" sozinho depois de um tempo sem mexer no PC. */
const statusAtual = () => (eu.status === 'disp' && st.ausenteAuto ? 'aus' : STATUS[eu.status] ? eu.status : 'disp');
const ocupado = () => statusAtual() === 'ocup';

/** Registro de eventos (vai para o arquivo de registros, para diagnosticar problemas). */
function registrar(nivel, texto) { invoke('registrar', { nivel, texto: String(texto).slice(0, 1500) }).catch(() => {}); }
let errosRegistrados = 0;
function registrarErro(onde, e) {
  if (++errosRegistrados > 80) return; // não enche o arquivo se algo entrar em laço
  registrar('erro', `${onde}: ${e?.stack || e?.message || e}`);
}
addEventListener('error', (e) => registrarErro('erro', e.error || e.message));
addEventListener('unhandledrejection', (e) => registrarErro('promessa', e.reason));
{ // avisos do código também vão para o registro
  const warn = console.warn.bind(console);
  console.warn = (...a) => { warn(...a); if (errosRegistrados++ < 80) registrar('aviso', a.map((x) => (x?.message || (typeof x === 'object' ? JSON.stringify(x) : x))).join(' ')); };
}

// Cada grupo de sons liga e desliga sozinho (Configurações > Sons).
const GRUPOS_SOM = [
  ['sala', 'Entrar e sair da sala', ['entrar', 'trocar', 'sair']],
  ['amigos', 'Online e offline', ['chegou', 'saiu']],
  ['mic', 'Microfone e áudio', ['mudo', 'ligado']],
  ['ptt', 'Apertar para falar', ['pttOn', 'pttOff']],
  ['live', 'Transmissão', ['live', 'liveFim']],
  ['msg', 'Mensagens', ['msg']],
  ['chamada', 'Chamadas', ['chamada', 'chamando']],
  ['cutucada', 'Cutucadas', ['cutucada']],
  ['digitar', 'Digitação', ['tecla', 'apagar']],
  ['bolha', 'Bolhas', ['bolha', 'estouro']],
  ['telas', 'Telas e painéis', ['abrir', 'fechar', 'aba', 'pegar', 'soltar']],
];
const PACOTES_SOM = [['aero', 'Aero'], ['recado', 'Recado'], ['console', 'Console'], ['cristal', 'Cristal'], ['bolhas', 'Bolhas']];
/** Para cada som, o pacote escolhido à mão no grupo dele (o resto segue o pacote geral). */
function aplicarPacoteSom() {
  const mapa = {};
  for (const [g, , sons] of GRUPOS_SOM) { const p = eu.sonsManual?.[g]; if (p) for (const s of sons) mapa[s] = p; }
  UI.definirPacote(eu.pacoteSom, mapa);
}
const grupoDoSom = (nome) => GRUPOS_SOM.find(([, , l]) => l.includes(nome))?.[0];

function som(nome) {
  if (!eu.sons || ocupado() || eu.sonsDesligados?.includes(grupoDoSom(nome))) return;
  UI.tocar(nome, eu.volSons / 100);
}

/** A bandeja mostra o mesmo estado que o app. */
function sincronizarBandeja() {
  st.salaBandeja = st.sala || null;
  invoke('bandeja_estado', { mudo: !!st.mudo, surdo: !!st.surdo, status: eu.status, chamada: !!st.sala }).catch(() => {});
}

const texto = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const corValida = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : CORES[0]);
const fmt = (n, c = 1) => (n == null || !isFinite(n) ? '–' : n.toFixed(c).replace('.', ','));

/** Aviso rápido embaixo: bolha de vidro com orbe e ícone. tipo: true = erro, 'ok' = deu certo, nada = informação. */
function aviso(msg, tipo = false) {
  const t = tipo === true ? 'erro' : tipo === 'ok' ? 'ok' : 'info';
  const box = $('avisos');
  const fechar = (a) => {
    clearTimeout(a._fim);
    if (UI.semMovimento()) { a.remove(); return; }
    a.classList.add('saindo');
    UI.animar(a, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(14px) scale(.9, .86)' }], { duration: 220, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }).finished.then(() => a.remove(), () => a.remove());
  };
  const tempo = (a, ms = 5000) => { clearTimeout(a._fim); a._fim = setTimeout(() => fechar(a), ms); a.style.setProperty('--dur', ms / 1000 + 's'); a.classList.remove('corre'); void a.offsetWidth; a.classList.add('corre'); };
  // o mesmo aviso de novo não empilha: o que já está na tela fica mais um tempo e pula
  const igual = [...box.children].find((x) => x._msg === msg && !x.classList.contains('saindo'));
  if (igual) { tempo(igual); UI.animar(igual, [{ transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 260, easing: UI.MOLA }); return; }
  const a = el('div', 'aviso-pop ' + t); a._msg = msg;
  a.setAttribute('role', t === 'erro' ? 'alert' : 'status');
  const orbe = el('span', 'aviso-orbe'); orbe.append(icone(t === 'erro' ? 'alerta' : t === 'ok' ? 'check' : 'info'));
  // o tempo que falta: um anel que vai se fechando em volta do ícone
  const anel = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); anel.setAttribute('viewBox', '0 0 36 36'); anel.classList.add('aviso-anel');
  const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', '18'); c.setAttribute('cy', '18'); c.setAttribute('r', '16.5'); c.setAttribute('pathLength', '100');
  anel.append(c); orbe.append(anel);
  a.append(orbe, el('span', 'aviso-txt', msg), el('span', 'aviso-tempo'));
  a.onclick = () => fechar(a);
  a.onmouseenter = () => clearTimeout(a._fim); // parado em cima: fica
  a.onmouseleave = () => tempo(a, 2500); // a barra recomeça com o tempo que sobra
  // um aviso por vez: o novo toma o lugar do anterior (empilhados, de tamanhos diferentes, ficava bagunçado)
  for (const x of [...box.children]) if (!x.classList.contains('saindo')) fechar(x);
  box.append(a);
  // na camada de cima (popover), reaberta a cada aviso: fica por cima das Configurações e de qualquer diálogo aberto
  if (!box.popover) box.popover = 'manual';
  try { if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); } catch {}
  tempo(a);
}

/** Foto de alguém (a sua ou a que um amigo mandou), ou null. */
function fotoDe(p) {
  if (!p) return null;
  if (p.id === eu.id || p.eu) return eu.foto;
  if (p.fotoId && st.fotos.has(p.fotoId)) return st.fotos.get(p.fotoId);
  return null;
}

function avatar(p, cls = '') {
  const a = el('div', 'avatar ' + cls);
  preencherAvatar(a, p);
  // aura de fala: só acende para quem está na mesma sala que você (transmissao.js acende e apaga pelo data-fala)
  const id = p?.eu ? eu.id : p?.id;
  if (id) {
    a.dataset.fala = id; if (falandoNaSala(id)) a.classList.add('falando');
    // a lista redesenhou com o cartão da pessoa aberto: a foto em GIF segue mexendo
    const cp = document.getElementById('cartao-perfil');
    if (cp && !cp.classList.contains('oculto') && cp._pessoa?.id === id) a.classList.add('gif-solto');
  }
  return a;
}
/** A pessoa está falando agora, na sala em que você está? (fora da sua sala, nunca) */
const falandoNaSala = (id) => !!st.sala && !!st.membros?.get(id)?._falando;
/** Formato da foto (cada um escolhe no perfil; todos veem). */
const formatoValido = (f) => (f === 'redondo' ? f : '');
function formatoDe(p) {
  if (!p) return '';
  if (p.id === eu.id || p.eu) return formatoValido(eu.formato);
  return formatoValido(p.formato ?? st.presenca.get(p.id)?.formato ?? eu.conhecidos?.[p.id]?.formato);
}
/** Foto de perfil válida: JPEG ou WebP (transparente), como texto "data:". */
/** "data:" de imagem inteiro conferido (só base64 depois da vírgula): vai para dentro de url("...") no CSS. */
const IMG_B64 = { jwg: /^data:image\/(jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/, png: /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/, jpg: /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/ };
const fotoValida = (s) => typeof s === 'string' && s.length < 200000 && IMG_B64.jwg.test(s);
/** Banner do perfil: JPEG, WebP ou GIF (animado), um pouco maior que a foto. */
const bannerValido = (s) => typeof s === 'string' && s.length < 360000 && IMG_B64.jwg.test(s);
const MOLDURAS = [['', 'Simples'], ['folha', 'Folha'], ['vidro', 'Vidro'], ['cromo', 'Cromo'], ['neon', 'Neon'], ['bolha', 'Bolha'], ['orvalho', 'Orvalho']];
const FONTES_NOME = [['', 'Padrão', ''], ['trebuchet', 'Trebuchet', '"Trebuchet MS", sans-serif'], ['tahoma', 'Tahoma', 'Tahoma, sans-serif'], ['franklin', 'Franklin', '"Franklin Gothic Medium", sans-serif'],
  ['georgia', 'Georgia', 'Georgia, serif'], ['script', 'Script', '"Segoe Script", cursive'], ['print', 'Segoe Print', '"Segoe Print", cursive'], ['comic', 'Comic', '"Comic Sans MS", cursive'],
  ['bahn', 'Bahnschrift', 'Bahnschrift, sans-serif'], ['impact', 'Impact', 'Impact, sans-serif'], ['mono', 'Console', '"Cascadia Mono", Consolas, monospace']];
/** Modelos de caixa de texto (com "Bolhas" ligado; todos veem a bolha que cada um escolheu). */
const BOLHAS_MSG = [['vidro', 'Vidro'], ['gota', 'Gota'], ['orvalho', 'Orvalho'], ['ceu', 'Céu'], ['folha', 'Folha'], ['lagoa', 'Lagoa'],
  ['perola', 'Pérola'], ['cromo', 'Cromo'], ['crepusculo', 'Crepúsculo'], ['ambar', 'Âmbar'], ['circuito', 'Circuito'], ['zen', 'Zen'], ['pers', 'A minha']];
/** A bolha que a pessoa montou: duas cores do fundo, texto, borda, forma e brilho (o que vem de fora passa por aqui). */
const FORMAS_BOLHA = [['redonda', 'Redonda'], ['quadrada', 'Quadrada'], ['folha', 'Folha'], ['gota', 'Gota']];
const BOLHA_PERS_PADRAO = { c1: '#9fd8ff', c2: '#3b8fe0', texto: '#ffffff', borda: '#2a6fb8', forma: 'redonda', brilho: true };
function bolhaPersValida(o) {
  if (!o || typeof o !== 'object') return null;
  const hex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  if (![o.c1, o.c2, o.texto, o.borda].every(hex) || !FORMAS_BOLHA.some(([k]) => k === o.forma)) return null;
  return { c1: o.c1, c2: o.c2, texto: o.texto, borda: o.borda, forma: o.forma, brilho: o.brilho !== false };
}
/** Pinta a bolha montada num elemento de mensagem (variáveis do CSS). */
function pintarBolhaPers(e, bp) {
  bp = bolhaPersValida(bp) || BOLHA_PERS_PADRAO;
  e.style.setProperty('--bp1', bp.c1); e.style.setProperty('--bp2', bp.c2); e.style.setProperty('--bpt', bp.texto); e.style.setProperty('--bpb', bp.borda);
  e.dataset.forma = bp.forma; e.classList.toggle('bp-brilho', bp.brilho);
}
const bolhaValida = (b) => (BOLHAS_MSG.some(([k]) => k === b) ? b : '');
// cada moldura tem duas versões: 'neon' (A) e 'neon-b' (B)
// moldura: "neon", "neon-b" e, com cor escolhida, "neon:#ff3cac" (versões antigas descartam a com cor e mostram sem moldura)
const molduraValida = (m) => {
  if (typeof m === 'string') m = m.replace(/^msn(?=-b|:|$)/i, 'folha'); // chave antiga da Folha (versões até a 1.3.1)
  const r = typeof m === 'string' && /^([a-z]+(?:-b)?)(?::#[0-9a-f]{6})?$/i.exec(m);
  return r && MOLDURAS.some(([k]) => k && (k === r[1] || k + '-b' === r[1])) ? m.toLowerCase() : '';
};
const CORES_NEON = ['#5ff3ff', '#ff3cac', '#b46bff', '#39ff88', '#ffe14d', '#ff7a2f', '#3d7bff', '#ffffff'];
/** A sua moldura como vai para os outros (com a cor, no neon). */
const minhaMoldura = () => { const m = molduraValida(eu.moldura); return m && m.startsWith('neon') && /^#[0-9a-f]{6}$/.test(eu.molduraCor || '') ? m + ':' + eu.molduraCor : m; };
function aplicarMoldura(a, mo) {
  const [base, cor] = (mo || '').split(':');
  const [f, v] = base.split('-');
  if (cor) a.style.setProperty('--mc', cor); else a.style.removeProperty('--mc');
  a.classList.toggle('mold-cor', !!cor);
  for (const [k] of MOLDURAS) if (k) a.classList.toggle('mold-' + k, f === k);
  a.classList.toggle('mold-b', !!f && v === 'b');
}
/** Efeito que passa pelo cartão do perfil ao abrir (só CSS, uma vez; nada fica animando). */
const EFEITOS_PERFIL = [['', 'Nenhum'], ['brilhos', 'Brilhos'], ['fogo', 'Fogo'], ['bolhas', 'Bolhas'], ['folhas', 'Folhas'], ['neve', 'Neve']];
const efeitoValido = (e) => (EFEITOS_PERFIL.some(([k]) => k && k === e) ? e : '');
/** Cor do contorno ou da sombra do nome ("#rrggbb" ou nada). */
const corFxValida = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null);
const fonteValida = (f) => (FONTES_NOME.some(([k]) => k === f) ? f : '');
/** O que a pessoa escolheu (moldura, fonte, banner): a sua, a de quem está online ou a de quem já passou. */
/** "Mexendo" é de cada fundo (antes era um só: parar as bolhas parava o céu, o pasto e a onda). */
const fundoDaVez = () => (eu.ceu ? 'ceu' : eu.cenario === 'colina' || eu.cenario === 'onda' ? eu.cenario : 'bolhas');
const fundoParado = (k = fundoDaVez()) => Array.isArray(eu.parados) && eu.parados.includes(k);
function extrasDe(p) {
  if (!p) return {};
  if (p.eu || p.id === eu.id) return { mo: minhaMoldura(), fn: fonteValida(eu.fonteNome), nct: corFxValida(eu.nomeContorno), nsb: corFxValida(eu.nomeSombra), ef: efeitoValido(eu.efeitoPerfil), bannerId: eu.bannerId, eb: bolhaValida(eu.estiloBolha) || 'vidro', bp: bolhaPersValida(eu.bolhaPers) };
  // modo calmo: o que os outros personalizaram aparece no padrão, sem animação
  if (eu.calmo) return { mo: '', fn: '', nct: null, nsb: null, ef: '', bannerId: null, eb: 'vidro', bp: null };
  const o = st.presenca.get(p.id) || eu.conhecidos?.[p.id] || p;
  return { mo: molduraValida(o.mo), fn: fonteValida(o.fn), nct: corFxValida(o.nct), nsb: corFxValida(o.nsb), ef: efeitoValido(o.ef), bannerId: o.bannerId || null, eb: bolhaValida(o.eb) || 'vidro', bp: bolhaPersValida(o.bp) };
}
/** A imagem atrás do nome na lista (a própria, se escolheu uma; se não, o banner). */
function placaDe(p) {
  if (!p) return null;
  if (p.eu || p.id === eu.id) return !eu.placa ? null : bannerValido(eu.placaImg) ? eu.placaImg : bannerDe(p);
  if (eu.calmo) return null;
  const o = st.presenca.get(p.id) || p;
  return o.plId ? st.banners?.get(o.plId) || null : o.pl ? bannerDe(p) : null;
}
function bannerDe(p) {
  if (!p) return null;
  if (p.eu || p.id === eu.id) return bannerValido(eu.banner) ? eu.banner : null;
  const id = extrasDe(p).bannerId;
  return id ? st.banners?.get(id) || null : null;
}
/** A pessoa escolheu "Sem cor"? */
const semCorDe = (p) => (p && (p.eu || p.id === eu.id) ? eu.corModo === 'nenhuma' : !!p?.semCor);
function preencherAvatar(a, p) {
  const foto = fotoDe(p);
  const fmt = formatoDe(p);
  const sem = semCorDe(p);
  const semBorda = !!foto && (p.eu || p.id === eu.id ? !!eu.semBorda : !!p.semBorda);
  const gp = typeof gradsDe === 'function' ? gradsDe(p).gp : null;
  const mo = extrasDe(p).mo;
  const chave = (foto ? 'f' + (p.fotoId || eu.fotoId) : 'l' + (p.nome || '?').charAt(0)) + (p.cor || '') + fmt + (sem ? 's' : '') + (semBorda ? 'b' : '') + (gp ? gp.join() : '') + mo;
  if (a._chave === chave) return;
  a._chave = chave;
  a.style.removeProperty('background');
  a.style.setProperty('--cor', p.cor || CORES[0]);
  a.classList.toggle('redondo', fmt === 'redondo');
  a.classList.toggle('sem-cor', sem);
  a.classList.toggle('sem-borda', semBorda);
  aplicarMoldura(a, mo);
  a.replaceChildren();
  if (foto?.startsWith('data:image/gif')) {
    // GIF: parado num quadro; só mexe com o mouse em cima (lista de online) ou falando (no CSS)
    const parado = el('canvas', 'gif-parado'), img = el('img', 'gif-anim'); img.alt = '';
    img.onload = () => { parado.width = img.naturalWidth; parado.height = img.naturalHeight; parado.getContext('2d').drawImage(img, 0, 0); };
    img.src = foto;
    a.append(parado, img);
  } else if (foto) { const img = el('img'); img.src = foto; img.alt = ''; a.append(img); }
  else a.textContent = (p.nome || '?').trim().charAt(0).toUpperCase() || '?';
  a.classList.toggle('carregando', !foto && !p.eu && p.id !== eu.id && !(p.nome || '').trim()); // ainda sem o perfil: contorno brilhando no lugar do "?"
  if (!foto && !sem && gp) a.style.background = gradCss(gp, 160); // gradiente do perfil no lugar da cor
}

/** Cópia de teste (perfis de uma letra: a, b, c...). O perfil "dono" (a build nova que o dono usa no dia a dia) conta como app de verdade. */
function souCopiaTeste() { return /^[a-z]$/.test(st.rede.perfil || ''); }
