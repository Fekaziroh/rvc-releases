'use strict';
// Rede: início do app, perfil, presença (quem está online), salas, microfone e conexões WebRTC.

// ------------------------------------------------------------ perfil
async function salvarPerfil() {
  await invoke('salvar_perfil', { dados: { ...eu } });
  definirAmigos();
}

let salvarDepois = null;
function salvarEmBreve() { clearTimeout(salvarDepois); salvarDepois = setTimeout(() => salvarPerfil().catch(() => {}), 400); }

function aplicarAparencia() {
  const raiz = document.documentElement;
  aplicarTema(); // (temas.js) base Aero/Claro/Escuro + as cores dos temas que mudam sozinhos
  raiz.classList.toggle('calmo', !!eu.calmo);
  if (st._calmo !== undefined && st._calmo !== !!eu.calmo) {
    // trocou o modo calmo: refaz o que mostra a personalização dos outros
    for (const li of st.pessoaEls.values()) li.remove();
    st.pessoaEls.clear();
    queueMicrotask(() => { render(); renderConversas(); });
  }
  st._calmo = !!eu.calmo;
  raiz.classList.toggle('botoes-gel', eu.botoes === 'gel');
  for (const seg of ['seg-botoes']) for (const b of $(seg).children) b.classList.toggle('sel', b.dataset.botoes === (eu.botoes === 'gel' ? 'gel' : 'padrao'));
  if (typeof CeuFundo !== 'undefined') CeuFundo.ligar(!!eu.ceu); // antes das bolhas: com o céu, elas param
  raiz.classList.toggle('sem-bolhas', (!eu.ceu && !!eu.cenario) || eu.bolhas === false); // antes de definirFundo, que já redesenha
  UI.definirFundo(fundoParado('bolhas') ? 'parado' : 'fluido', () => som('estouro'));
  aplicarFundoGrad();
  if (typeof aplicarFundoCor === 'function') aplicarFundoCor();
  const estiloMsg = ['bolhas', 'classico'].includes(eu.estiloMsg) ? eu.estiloMsg : 'linhas';
  raiz.classList.toggle('msgs-bolhas', estiloMsg === 'bolhas');
  raiz.classList.toggle('msgs-classico', estiloMsg === 'classico');
  for (const b of $('seg-msgs').children) b.classList.toggle('sel', b.dataset.msgs === estiloMsg);
  CenarioFundo.ligar(eu.ceu ? null : eu.cenario);
  const rastro = eu.luzMouse === false ? 'nenhum' : eu.rastro || 'luz'; // (antes: só ligado/desligado)
  LuzMouse.cor(eu.corRastro && eu.corRastro !== 'auto' ? eu.corRastro : corRastroDoTema());
  LuzMouse.ligar(rastro);
  for (const b of $('cores-rastro').children) b.classList.toggle('sel', b.dataset.cor === (eu.corRastro || 'auto'));
  for (const b of $('seg-rastro').children) b.classList.toggle('sel', b.dataset.rastro === rastro);
  chave($('cfg-sw-mexe'), !fundoParado());
  $('rot-mexe').textContent = eu.ceu ? 'Céu mexendo' : eu.cenario === 'onda' ? 'Onda mexendo' : eu.cenario === 'colina' ? 'Pasto mexendo' : 'Bolhas mexendo';
  $('rot-mexe').dataset.dica = eu.ceu ? 'Nuvens, pássaros, estrelas e chuva' : eu.cenario === 'colina' ? 'Nuvens andando e morros que acompanham o mouse' : 'Acompanham o mouse';
  for (const b of $('seg-ceu').children) b.classList.toggle('sel', b.dataset.ceu === fundoAtual());
  const padrao = fundoAtual() === '0';
  $('sub-padrao').classList.toggle('oculto', !padrao);
  chave($('cfg-sw-bolhas'), eu.bolhas !== false); chave($('cfg-sw-grad'), eu.fundoGrad === true);
  $('linha-hora').classList.toggle('oculto', !['1', '3'].includes(fundoAtual())); chave($('cfg-sw-hora'), eu.horaDia !== false);
  $('linha-bolhas-mexe').classList.toggle('oculto', (padrao && eu.bolhas === false) || fundoAtual() === '5'); // a cor não mexe
  renderFundoGrad();
  if (typeof renderFundoCor === 'function') renderFundoCor();
  if (typeof renderMeioCfg === 'function') renderMeioCfg();
  $('marca-icone').src = `img/rvc-${iconeAtual()}-128.png`;
  $('sobre-icone').src = `img/rvc-${iconeAtual()}-128.png`;
  aplicarIconeJanela();
  if (typeof atualizarBarras === 'function') atualizarBarras();
}

/** O ícone da janela, da barra de tarefas e da bandeja acompanha a cor escolhida (ou o tema, no automático). */
let iconeJanela = '';
async function aplicarIconeJanela() {
  const cor = iconeAtual();
  if (cor === iconeJanela) return;
  iconeJanela = cor;
  try {
    const bytes = new Uint8Array(await (await fetch(`img/rvc-${cor}-256.png`)).arrayBuffer());
    await invoke('definir_icone', { png: Array.from(bytes), cor });
    if (typeof atualizarAvisos === 'function') { iconeBandeja = null; atualizarAvisos(true); } // a bolinha de não lidas usa o ícone novo
  } catch (e) { registrar('aviso', 'ícone da janela: ' + e); }
}

/** Cor do rastro no automático: tirada do tema que está na tela. */
function corRastroDoTema() {
  if (document.documentElement.dataset.tema === 'escuro') return '#c9d2de';
  const m = getComputedStyle(document.documentElement).getPropertyValue('--acento').match(/\d+/g);
  if (!m) return '#9fd6ff';
  return '#' + m.slice(0, 3).map((v) => Math.round(+v + (255 - +v) * 0.35).toString(16).padStart(2, '0')).join('');
}
async function iniciar() {
  performance.mark('iniciar');
  const p = await invoke('carregar_perfil');
  performance.mark('perfil');
  if (p && typeof p === 'object') {
    for (const k of Object.keys(eu)) if (p[k] != null) eu[k] = p[k];
  }
  if (!eu.id) eu.id = crypto.randomUUID();
  if (typeof prepararAssinatura === 'function') prepararAssinatura().then(() => anunciar()).catch((e) => registrar('aviso', 'assinatura: ' + e));
  if (!QUALIDADES[eu.qualidade]) eu.qualidade = '1080';
  if (!OPCOES_FPS.includes(eu.fps)) eu.fps = 60;
  eu.cor = corValida(eu.cor);
  if (!['auto', 'nenhuma'].includes(eu.corModo)) eu.corModo = 'fixa';
  eu.corFixa = typeof eu.corFixa === 'string' && /^#[0-9a-f]{6}$/i.test(eu.corFixa) ? eu.corFixa : eu.corModo === 'fixa' ? eu.cor : CORES[0];
  if (!Array.isArray(eu.amigos)) eu.amigos = [];
  // o Personalizado saiu (o Cor tem a paleta mais bonita): quem estava nele vai para o Cor com o destaque que tinha
  if (eu.tema === 'pers') { eu.temaCor = corHex(eu.temaPers?.acento, null) || eu.temaCor; eu.tema = 'cor'; }
  // quem nunca escolheu um ícone fica no automático (a 0.4.0 experimental gravava "azul" como padrão)
  if (!eu.iconeEscolhido || !ICONES_APP.some(([k]) => k === eu.icone)) eu.icone = 'auto';
  if (!fotoValida(eu.foto)) { eu.foto = null; eu.fotoId = null; }
  if (!bannerValido(eu.placaImg) || !idFotoValido(eu.placaImgId)) { eu.placaImg = null; eu.placaImgId = null; }
  for (const k of ['jogosFixos', 'jogosOcultos']) eu[k] = Array.isArray(eu[k]) ? [...new Set(eu[k].filter((x) => typeof x === 'string' && x.trim() && x.length <= 48))].slice(0, k === 'jogosFixos' ? 4 : 60) : [];
  if (!chaveGiphyValida(eu.giphy)) eu.giphy = null;
  // insígnias Veterano e Streamer: desde quando usa o app (a data em que o perfil foi criado) e o tempo ao vivo
  eu.horasLive = Math.max(0, Math.min(1e11, Number(eu.horasLive) || 0));
  eu.desde = Number(eu.desde) || 0;
  if (!(eu.desde > 1.6e12 && eu.desde <= Date.now())) {
    const c = Number(await invoke('criado_perfil').catch(() => 0)) || 0;
    eu.desde = c > 1.6e12 && c <= Date.now() ? c : Date.now();
    salvarEmBreve();
  }
  // a data mais antiga do app neste PC (pasta de dados, registros, conversas...): só puxa para trás
  invoke('primeiro_uso').then((t) => usoDesde(Number(t) || 0)).catch(() => {});
  if (!['auto', 'radmin', 'ipv6', 'meuip'].includes(eu.conexao)) eu.conexao = 'auto';
  eu.codigos = Array.isArray(eu.codigos) ? [...new Set(eu.codigos.filter((x) => typeof x === 'string' && lerCodigo(x)))].slice(0, 32) : [];
  eu.vistos6 = eu.vistos6 && typeof eu.vistos6 === 'object' && !Array.isArray(eu.vistos6)
    ? Object.fromEntries(Object.entries(eu.vistos6).filter(([k, v]) => k.length <= 64 && typeof v === 'string' && v.length <= 60).slice(-32)) : {};
  if (eu.sobrepor && typeof eu.sobrepor !== 'object') eu.sobrepor = null;
  eu.tocVol = Math.max(0, Math.min(100, Number(eu.tocVol) || 0));
  if (!eu.atalhos || typeof eu.atalhos !== 'object' || Array.isArray(eu.atalhos)) eu.atalhos = {}; // conferido de novo em fala.js
  for (const k of ['fundoCor', 'temaCor', 'molduraCor']) if (eu[k] != null && !/^#[0-9a-f]{6}$/i.test(eu[k])) eu[k] = null;
  // 1.2.6: Caixas vira o padrão das mensagens; quem estava em Linhas passa uma vez (depois escolhe o que quiser)
  // "mexendo" separado por fundo: quem tinha parado, parou as bolhas (era o nome da chave)
  if (!eu.paradosPadrao) { eu.parados = eu.fundo === 'parado' ? ['bolhas'] : []; eu.paradosPadrao = true; }
  // 1.3.2: nomes novos para o fundo Onda, o estilo Clássico das mensagens e os pacotes Recado e Console
  const NOVO = { xmb: 'onda', msn: 'classico' }, NOVO_SOM = { msn: 'recado', xmb: 'console' };
  if (Array.isArray(eu.parados)) eu.parados = eu.parados.map((x) => (x === 'xmb' ? 'onda' : x));
  if (eu.cenario === 'xmb') eu.cenario = NOVO.xmb;
  if (eu.estiloMsg === 'msn') eu.estiloMsg = NOVO.msn;
  if (NOVO_SOM[eu.pacoteSom]) eu.pacoteSom = NOVO_SOM[eu.pacoteSom];
  if (eu.sonsManual && typeof eu.sonsManual === 'object') for (const [k, v] of Object.entries(eu.sonsManual)) if (NOVO_SOM[v]) eu.sonsManual[k] = NOVO_SOM[v];
  if (typeof eu.moldura === 'string') eu.moldura = molduraValida(eu.moldura.split(':')[0]) || '';
  if (!Array.isArray(eu.parados) || !eu.parados.every((x) => ['bolhas', 'ceu', 'colina', 'onda'].includes(x))) eu.parados = [];
  // 1.3: fundos novos; quem atualiza volta uma vez para o Padrão (o tema fica)
  if (!eu.fundo13) { if (p && typeof p === 'object' && p.id) { eu.ceu = false; eu.cenario = null; } eu.fundo13 = true; }
  if (!eu.caixasPadrao) { if (eu.estiloMsg !== 'classico') eu.estiloMsg = 'bolhas'; eu.caixasPadrao = true; }
  eu.grupo = grupoValido(eu.grupo) || { nome: GRUPO_PADRAO, ts: 0 };
  eu.micVol = Math.min(200, Math.max(0, Number(eu.micVol) || 100));
  eu.sens = Math.min(-10, Math.max(-90, Number(eu.sens) || -60));
  if (!STATUS[eu.status]) eu.status = 'disp';
  if (typeof eu.statusAte !== 'number') delete eu.statusAte;
  if (!fotoValida(eu.grupoFoto)) eu.grupoFoto = null;
  eu.volSons = Number.isFinite(+eu.volSons) ? Math.min(100, Math.max(0, +eu.volSons)) : 60;
  eu.sonsDesligados = Array.isArray(eu.sonsDesligados) ? eu.sonsDesligados.filter((k) => GRUPOS_SOM.some(([g]) => g === k)) : [];
  eu.maxFotos = Number(eu.maxFotos) === 0 ? 0 : Math.min(500, Math.max(10, Math.round(Number(eu.maxFotos)) || 30)); // 0 = sem limite
  if (!['padrao', 'pesado', 'bolha', 'vidro', 'gota'].includes(eu.somTecla)) eu.somTecla = 'padrao';
  UI.definirTecla(eu.somTecla);
  aplicarPacoteSom();
  const a = eu.atualizar && typeof eu.atualizar === 'object' ? eu.atualizar : {};
  eu.atualizar = { auto: a.auto !== false, horas: Math.min(72, Math.max(1, Number(a.horas) || 6)), experimentais: !!a.experimentais };
  eu.bio = texto(eu.bio, 80);
  eu.sobre = texto(eu.sobre, 190); eu.pronomes = texto(eu.pronomes, 24); eu.efeitoPerfil = efeitoValido(eu.efeitoPerfil);
  eu.notas = Object.fromEntries(Object.entries(eu.notas && typeof eu.notas === 'object' ? eu.notas : {}).filter(([k, v]) => k.length <= 64 && typeof v === 'string' && v.trim()).slice(0, 500).map(([k, v]) => [k, texto(v, 200)]));
  if (eu.fala !== 'tecla') eu.fala = 'voz';
  eu.ptt = pttValido(eu.ptt);
  eu.colunas = colunasValidas(eu.colunas);
  eu.divSalas = fracaoSalas(eu.divSalas);
  // volume de cada pessoa (0 a 200%) fica de uma vez para a outra
  eu.volPes = Object.fromEntries(Object.entries(eu.volPes && typeof eu.volPes === 'object' && !Array.isArray(eu.volPes) ? eu.volPes : {})
    .filter(([k, v]) => idOk(k) && Number.isFinite(v) && v >= 0 && v <= 200 && v !== 100).slice(-200));
  Object.assign(st.volumes, eu.volPes);
  eu.volTela = Object.fromEntries(Object.entries(eu.volTela && typeof eu.volTela === 'object' && !Array.isArray(eu.volTela) ? eu.volTela : {})
    .filter(([k, v]) => idOk(k) && Number.isFinite(v) && v >= 0 && v < 100).slice(-200));
  Object.assign(st.volumesTela, eu.volTela);
  eu.conhecidos = conhecidosValidos(eu.conhecidos);
  eu.amizade = amizadeValida(eu.amizade);
  eu.codigoGrupo = codigoGrupoValido(eu.codigoGrupo);
  if (eu.codigoGrupo) setTimeout(render, GRUPO_ESPERA + 500);
  iniciarAtividade();
  abrirIpPublico();
  if (eu.redeVirtual === 'tailscale') invoke('definir_rede_virtual', { tailscale: true }).catch(() => {});
  prepararTags();
  eu.dms = dmsValidas(eu.dms);
  eu.conversaAberta = eu.conversaAberta !== false;
  eu.camera = texto(eu.camera, 200);
  eu.formato = formatoValido(eu.formato);
  eu.relogio = eu.relogio !== false;
  eu.clima = climaValido(eu.clima);
  setTimeout(() => { if (typeof atualizarClima === 'function') atualizarClima(); }, 0);
  eu.nomesSalas = nomesSalasValidos(eu.nomesSalas) || { ts: 0, nomes: {} };
  eu.servidor = servidorValido(eu.servidor);
  if (eu.servidor?.id) eu.servidor = null;
  eu.servidores = servidoresValidos(eu.servidores);
  validarPacotes(); // emojis e sons dos servidores (depois dos servidores: só os de que ainda sou)
  eu.srvsFim = (Array.isArray(eu.srvsFim) ? eu.srvsFim : []).map((f) => ({ rec: servidorValido(f?.rec), ate: Number(f?.ate) })).filter((f) => f.rec?.fim && f.ate > Date.now()).slice(-10);
  eu.barraSrvs = (Array.isArray(eu.barraSrvs) ? eu.barraSrvs : []).filter((x) => x === 'geral' || idServidorOk(x)).slice(0, BARRA_MAX);
  eu.srvsFixos = [...new Set((Array.isArray(eu.srvsFixos) ? eu.srvsFixos : []).filter((x) => x === 'geral' || idServidorOk(x)))].slice(0, BARRA_MAX);
  st.srv = srvExtra(eu.srvAtual) ? eu.srvAtual : 'geral';
  eu.auditoria = entradasValidas(eu.auditoria).slice(-AUDIT_MAX);
  eu.silenciadas = Array.isArray(eu.silenciadas) ? eu.silenciadas.filter((x) => typeof x === 'string' && x.length <= 70).slice(-100) : [];
  eu.avisarMsgs = eu.avisarMsgs !== false;
  eu.tomPele = Number.isInteger(eu.tomPele) && eu.tomPele >= 0 && eu.tomPele <= 5 ? eu.tomPele : 0;
  eu.emojisRecentes = Array.isArray(eu.emojisRecentes) ? eu.emojisRecentes.filter((e) => typeof e === 'string' && e.length <= 16).slice(0, 24) : [];
  eu.layoutSala = layoutSalaValido(eu.layoutSala);
  eu.conversasVisiveis = eu.conversasVisiveis !== false;
  eu.coresRecentes = Array.isArray(eu.coresRecentes) ? eu.coresRecentes.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8) : [];
  aplicarAparencia();
  aplicarIdioma();
  marcarIdioma();
  UI.definirSaida(eu.saida);
  st.versao = await invoke('versao_app').catch(() => '');
  $('versao-txt').textContent = st.versao;
  invoke('definir_fechar', { bandeja: eu.fecharBandeja !== false }).catch(() => {});

  st.rede = await invoke('rede_info');
  limparTestesAntigos();
  carregarFotosGuardadas().catch(() => {});
  await listen('rede', (e) => { st.rede = e.payload; anunciar(); render(); if (typeof renderRedeVirtual === 'function') renderRedeVirtual(); });
  await listen('presenca', (e) => receberPresenca(e.payload));
  await listen('sinal', (e) => receberSinal(e.payload));
  await listen('bandeja', (e) => aoClicarBandeja(e.payload));
  await listen('janela', (e) => aoMudarJanela(e.payload));
  definirAmigos();

  ligarBotoes();
  ligarPedirTag();
  anunciar();
  render();
  sincronizarBandeja();
  setInterval(tique, 1000);
  setInterval(() => invoke('vivo').catch(() => {}), 5000);
  invoke('vivo').catch(() => {});
  setInterval(verAusente, 15000);
  performance.mark('pronto'); // marcas da abertura (medir: performance.getEntriesByType('mark'))
  // sem nome (perfil novo ou mexido à mão): o primeiro uso, que só sai com nome e nome de usuário
  if (!eu.nome) abrirBoasVindas();
  else {
    verRelatorioPendente();
    if (eu.ultimaVersao !== st.versao) mostrarNovidades();
    setTimeout(pedirTag, 1200); // nome de usuário obrigatório: abre por cima das novidades
  }
}

/** "Ausente" sozinho depois de um tempo sem mexer no PC; volta quando mexe. */
async function verAusente() {
  if (eu.statusAte && Date.now() >= eu.statusAte) definirStatus('disp'); // o tempo do status acabou
  if (typeof verLembretes === 'function') verLembretes();
  const ms = await invoke('ocioso').catch(() => 0);
  const aus = ms > AUSENTE_MIN * 60000;
  if (aus === st.ausenteAuto) return;
  st.ausenteAuto = aus;
  anunciar();
  renderEu();
}

Object.assign(ICONES, {
  sino: '<path class="d" d="M6 10a6 6 0 0 1 12 0c0 4.2 1.6 5.8 2.5 6.5H3.5C4.4 15.8 6 14.2 6 10Z"/><path d="M6 10a6 6 0 0 1 12 0c0 4.2 1.6 5.8 2.5 6.5H3.5C4.4 15.8 6 14.2 6 10Z"/><path d="M10 19.5a2 2 0 0 0 4 0"/>',
});
/** "Avisar quando ficar online": a lista fica no perfil. */
const avisaOnline = (id) => Array.isArray(eu.avisarOnline) && eu.avisarOnline.includes(id);
function alternarAvisoOnline(id) {
  const l = Array.isArray(eu.avisarOnline) ? eu.avisarOnline.filter(idOk) : [];
  eu.avisarOnline = l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-50);
  salvarEmBreve();
}
function itemAvisoOnline(id) {
  if (!idOk(id) || id === eu.id) return null;
  return { texto: 'Avisar quando ficar online', icone: icone('sino'), marcado: avisaOnline(id), acao: () => alternarAvisoOnline(id) };
}
function avisarSeOnline(p) {
  if (!avisaOnline(p.id) || ocupado()) return;
  // conexão que cai e volta em seguida não avisa de novo
  st.avisouOnline ||= new Map();
  if (Date.now() - (st.avisouOnline.get(p.id) || 0) < 10 * 60e3) return;
  st.avisouOnline.set(p.id, Date.now());
  som('chegou');
  aviso(`${p.nome} ficou online.`, 'ok');
  if (!janelaAtiva()) avisoCanto({ pessoa: p, titulo: p.nome, texto: eu.idioma === 'en' ? 'Is online' : 'Ficou online', alvo: convDm(p.id) });
}

/** ate: o status volta para Disponível nessa hora (0 = até mudar). */
function definirStatus(s, ate = 0) {
  if (!STATUS[s] || (s === eu.status && !ate && !eu.statusAte)) return;
  eu.status = s;
  if (ate > Date.now()) eu.statusAte = ate; else delete eu.statusAte;
  salvarEmBreve();
  anunciar();
  render();
  sincronizarBandeja();
}

function aoClicarBandeja(id) {
  if (id === 'mic') $('btn-mic').click();
  else if (id === 'audio') alternarSurdo();
  else if (id?.startsWith('st-')) definirStatus(id.slice(3));
  else if (id === 'sair-chamada' && st.sala) sairSala();
  else if (id === 'sair') { clearTimeout(salvarDepois); if (st.sala) sairSala(); salvarPerfil().catch(() => {}); return; }
  sincronizarBandeja(); // o menu marca sozinho ao clicar; volta para o estado real
}

/** Janela foi para a bandeja (ou voltou). Na primeira vez, avisa que o app continua aberto. */
function aoMudarJanela(estado) {
  document.documentElement.classList.toggle('oculta', estado === 'bandeja');
  if (estado === 'bandeja') {
    registrar('info', 'janela na bandeja');
    if (!eu.avisoBandeja) {
      eu.avisoBandeja = true;
      salvarEmBreve();
      invoke('notificar', { titulo: 'O RVC! foi minimizado', texto: 'Minimizado na bandeja. Para fechar, use o botão direito no ícone.' }).catch(() => {});
    }
  }
}
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('oculta', document.hidden));

// ------------------------------------------------------------ presença
/** Apareceu alguém novo (acabou de abrir o app): responde logo, em vez de esperar o próximo anúncio (até 2,5 s). No máximo 1 por segundo. */
let tNovato = null, ultNovato = 0;
function responderNovato() {
  if (tNovato || Date.now() - ultNovato < 1000) return;
  tNovato = setTimeout(() => { tNovato = null; ultNovato = Date.now(); anunciar(); }, 150 + Math.random() * 250);
}
// um registro de servidor criado por anúncio, revezando (todos juntos não cabem no pacote)
let vezSrv = 0;
function registroDaVez() {
  const l = [...eu.servidores.filter((e) => e.rec).map((e) => e.rec), ...eu.srvsFim.filter((f) => f.ate > Date.now()).map((f) => f.rec)];
  return l.length ? l[vezSrv++ % l.length] : undefined;
}
function anunciar() {
  const vez = ++grupoCifra.vez;
  cifrarAnuncio({
      id: eu.id, nome: eu.nome, cor: eu.cor,
      sala: st.sala, salaNome: st.salaNome, privada: st.privada,
      mudo: st.mudo, surdo: st.surdo, transmitindo: transmitindo(), fotoId: eu.fotoId,
      grupo: eu.grupo, status: statusAtual(), bio: eu.bio, formato: eu.formato || undefined, semCor: eu.corModo === 'nenhuma' || undefined, semBorda: eu.semBorda || undefined, salas: eu.nomesSalas.ts ? eu.nomesSalas : undefined, srv: eu.servidor || undefined,
      srvs: eu.servidores.length ? eu.servidores.map((e) => e.id) : undefined, srvd: eu.servidores.length ? Object.fromEntries(eu.servidores.map((e) => [e.id, e.entrou || 0])) : undefined, srvx: registroDaVez(), salaSrv: st.sala && !st.privada ? st.salaSrv : undefined,
      chSeg: st.sala && st.chInicio ? Math.round((Date.now() - st.chInicio) / 1000) : undefined, // há quanto tempo a chamada da sala existe
      viz: vizinhosParaAnunciar(), // por IPv6 / IP público: quem eu já alcanço (basta um código para achar o grupo todo)
      ver: st.versao || undefined, prv: st.minhaPrevia && transmitindo() && !st.privada ? st.minhaPrevia.id : undefined, // quem tem versão antiga (sem conversa, por exemplo) aparece assim para os outros
      teste: souCopiaTeste() || undefined, // cópias de teste não ficam nas listas dos outros
      pk: eu.assin?.pub || undefined, // chave pública das mensagens assinadas
      cf: eu.assin?.pub ? 1 : undefined, // aceito mensagens diretas cifradas
      ...tagsParaAnunciar(), // nome de usuário (o meu e alguns dos outros, assinados)
      ...atividadeParaAnunciar(), // jogando, ouvindo, coleção de jogos
      gn: gradNomeValido(eu.gradNome) ? gradCompat(gradNomeValido(eu.gradNome)) : undefined, gnx: meuGnx() || undefined, gp: gradValido(eu.gradPerfil) || undefined, // gradientes do nome e do perfil
      mo: minhaMoldura() || undefined, fn: fonteValida(eu.fonteNome) || undefined, nct: corFxValida(eu.nomeContorno) || undefined, nsb: corFxValida(eu.nomeSombra) || undefined, ef: efeitoValido(eu.efeitoPerfil) || undefined, sm: texto(eu.sobre, 190).trim() || undefined, pr: texto(eu.pronomes, 24).trim() || undefined, eb: bolhaValida(eu.estiloBolha) || undefined, bp: eu.estiloBolha === 'pers' ? bolhaPersValida(eu.bolhaPers) || BOLHA_PERS_PADRAO : undefined, bannerId: bannerValido(eu.banner) ? eu.bannerId : undefined, pl: eu.placa && (bannerValido(eu.banner) || bannerValido(eu.placaImg)) ? 1 : undefined, plId: eu.placa && bannerValido(eu.placaImg) ? eu.placaImgId : undefined, dg: eu.desde ? Math.floor(eu.desde / 864e5) : undefined, hl: eu.horasLive >= 36e5 ? Math.floor(eu.horasLive / 36e5) : undefined,
      xp: pacotesParaAnunciar(), // versão dos emojis e sons de cada servidor (quem tem diferente pede a lista)
      vd: testemunhosParaAnunciar(), // desde quando eu vejo os amigos (quem trocou de PC recupera Fundador e patente)
  }).then((dados) => { if (dados && vez === grupoCifra.vez) return invoke('anunciar', { dados }); }).catch(() => {});
}

// ------------------------------------------------------------ desde quando a pessoa usa o RVC!
// Sem servidor, quem usa desde o começo só tem como provar pela própria pasta do app. Se ela é nova (PC novo, pasta
// trocada numa atualização), os amigos contam: cada um anuncia desde quando vê a pessoa (a primeira mensagem dela no
// histórico, a chave dela, o primeiro anúncio), e o app dela fica com a data mais antiga que um amigo conhecido confirmar.
const RVC_INICIO = Date.UTC(2026, 9, 1); // antes disso o RVC! não existia (data errada vira nada)
function usoDesde(t) {
  if (!(t >= RVC_INICIO && t <= Date.now()) || (eu.desde && t >= eu.desde - 864e5)) return false;
  eu.desde = t; salvarEmBreve();
  if (typeof render === 'function') render();
  return true;
}
/** O que eu sei dos amigos online: só de quem anuncia uma data mais nova do que a que eu vi (no máximo 6, para o anúncio ficar pequeno). */
function testemunhosParaAnunciar() {
  if (souCopiaTeste()) return undefined;
  const r = {};
  for (const [id, p] of st.presenca) {
    const des = eu.conhecidos[id]?.des;
    if (!p.offline && des >= RVC_INICIO && (!p.dg || des < p.dg * 864e5 - 2 * 864e5)) r[id] = Math.floor(des / 864e5);
    if (Object.keys(r).length >= 6) break;
  }
  return Object.keys(r).length ? r : undefined;
}
/** Um amigo conhecido diz desde quando me vê. */
function lerTestemunho(d) {
  const dia = d?.vd?.[eu.id];
  // só de quem eu já via havia pelo menos um dia (um desconhecido que acabou de aparecer não muda a minha data)
  const vejoDesde = eu.conhecidos[d.id]?.des;
  if (!Number.isInteger(dia) || !(vejoDesde <= Date.now() - 864e5) || d.teste || d.id === eu.id) return;
  if (usoDesde(dia * 864e5)) { registrar('info', 'desde quando uso o RVC: data mais antiga confirmada por um amigo'); anunciar(); }
}
/** Mensagens antigas no histórico: provam desde quando eu e os outros usamos o app. */
function provasDoHistorico(msgs) {
  for (const m of msgs) {
    if (!(m?.ts >= RVC_INICIO) || !m.de) continue;
    if (m.de === eu.id) usoDesde(m.ts);
    else { const c = eu.conhecidos[m.de]; if (c && !(c.des <= m.ts)) c.des = m.ts; }
  }
}

/** Ferramentas de teste: a cópia avisa que saiu antes de ser fechada à força (senão some dos outros só depois de 10 s). */
function despedir() { return cifrarAnuncio({ id: eu.id }).then((d) => d && invoke('anunciar', { dados: { ...d, saiu: true } })); }

// ------------------------------------------------------------ código do grupo
// Com código, o anúncio sai cifrado (AES-GCM, chave tirada do código): quem não tem o mesmo código não lê nem forja a
// presença, e sem presença nada mais é aceito (aoReceberSinal). Sem código, fica como sempre foi.
const grupoCifra = { codigo: null, chave: null, vez: 0 };
const CODIGO_LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function codigoGrupoValido(c) {
  const t = typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 64) : '';
  return t.replace(/-/g, '').length >= 6 ? t : null;
}
function gerarCodigoGrupo() {
  const r = crypto.getRandomValues(new Uint8Array(16));
  const s = [...r].map((b) => CODIGO_LETRAS[b % 32]).join('');
  return s.match(/.{4}/g).join('-');
}
async function chaveDoGrupo() {
  const c = eu.codigoGrupo;
  if (!c || !crypto.subtle) return null;
  if (grupoCifra.codigo !== c) {
    // uma conta só por código: antes, cada anúncio e cada pacote que chegava durante a conta começava outra (200 mil voltas cada)
    if (grupoCifra.calculando?.codigo !== c) {
      const enc = new TextEncoder();
      const p = crypto.subtle.importKey('raw', enc.encode(c.replace(/-/g, '')), 'PBKDF2', false, ['deriveKey'])
        .then((base) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt: enc.encode('rvc-grupo-v1'), iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']))
        .then((k) => { if (eu.codigoGrupo === c) { grupoCifra.codigo = c; grupoCifra.chave = k; } return k; })
        .finally(() => { if (grupoCifra.calculando?.p === p) grupoCifra.calculando = null; });
      grupoCifra.calculando = { codigo: c, p };
    }
    const chave = await grupoCifra.calculando.p;
    if (eu.codigoGrupo !== c) return chaveDoGrupo(); // mudou enquanto calculava
    grupoCifra.codigo = c; grupoCifra.chave = chave;
  }
  return grupoCifra.chave;
}
/** deflate-raw. Ao abrir, para no teto (`max`): um pacote pequeno que abre em gigas travava o app antes de conferir o tamanho. */
async function comprimir(u8, sim, max = 2 * 1024 * 1024) {
  const fluxo = new Blob([u8]).stream().pipeThrough(sim ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'));
  if (sim) return new Uint8Array(await new Response(fluxo).arrayBuffer());
  const leitor = fluxo.getReader(), partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > max) { leitor.cancel().catch(() => {}); throw new Error('grande demais'); }
    partes.push(value);
  }
  const u = new Uint8Array(total);
  let i = 0;
  for (const p of partes) { u.set(p, i); i += p.length; }
  return u;
}
async function cifrarAnuncio(d) {
  const chave = await chaveDoGrupo();
  if (!chave) return d;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, await comprimir(new TextEncoder().encode(JSON.stringify(d)), true)));
  const u = new Uint8Array(12 + ct.length); u.set(iv); u.set(ct, 12);
  return { c: b64(u) };
}
async function receberPresenca(ev) {
  const d = ev?.dados;
  if (!d || typeof d !== 'object') return;
  const chave = await chaveDoGrupo();
  if (!chave) { if (!d.c) aoReceberPresenca(ev); return; } // sem código: anúncio cifrado é de outro grupo
  if (typeof d.c !== 'string' || d.c.length > 12000) return; // com código: só o cifrado com o mesmo código
  try {
    const u = deb64(d.c);
    const claro = await comprimir(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, chave, u.subarray(12))), false, 65536);
    const p = JSON.parse(new TextDecoder().decode(claro));
    if (!p || typeof p !== 'object' || Array.isArray(p)) return;
    aoReceberPresenca({ ip: ev.ip, dados: { ...p, porta: d.porta, ip: d.ip, saiu: d.saiu } });
  } catch {} // outro código ou pacote estragado
}
const GRUPO_ESPERA = 12000;
/** Com código e ninguém aparecendo: aviso acima do Online (código diferente ou outra VPN). */
function renderAvisoGrupo() {
  const ul = $('lista-pessoas');
  let box = $('aviso-grupo');
  const sozinho = eu.codigoGrupo && conectado() && performance.now() - (st.grupoDesde || 0) > GRUPO_ESPERA && !st.presenca.size;
  if (!sozinho) { box?.remove(); return; }
  if (box) return;
  box = el('div', 'aviso-grupo'); box.id = 'aviso-grupo';
  const t = el('div', 'txt'); t.append(el('b', '', 'Ninguém com este código'), el('small', '', 'Confira o código e a VPN de cada um'));
  box.append(icone('alerta'), t);
  box.dataset.dica = 'Todos precisam do mesmo código e da mesma rede (Radmin ou Tailscale)';
  box.onclick = () => abrirConfig('rede');
  ul.closest('.cheia').querySelector('.coluna-topo').before(box);
}
/** Servidor aberto numa rede diferente da minha: aviso acima do Online, clique troca.
 *  No Geral (que não tem rede fixa): em Só IPv6 / IP público e ninguém aparecendo, os outros devem estar na VPN
 *  (antes não avisava nada e todo mundo só aparecia offline). */
let avisoRedeEspera = 0;
function renderAvisoRede() {
  const e = st.srv !== 'geral' && eu.servidores.find((x) => x.id === st.srv);
  let r = e && (e.rec?.rede || e.rede), geral = false;
  const minha = minhaRede(), semVpn = minha === 'ipv6' || minha === 'meuip';
  if (!e && semVpn && conectado() && !pessoasVisiveis().some((p) => doServidor(p))) {
    const falta = GRUPO_ESPERA - (performance.now() - (st.redeDesde || 0));
    if (falta <= 0) { r = eu.redeVirtual === 'tailscale' ? 'tailscale' : 'radmin'; geral = true; }
    else if (!avisoRedeEspera) avisoRedeEspera = setTimeout(() => { avisoRedeEspera = 0; render(); }, falta + 300);
  }
  let box = $('aviso-rede');
  if (!r || r === minha) { box?.remove(); return; }
  if (box?.dataset.rede === r + minha + geral) return;
  box?.remove();
  box = el('div', 'aviso-grupo'); box.id = 'aviso-rede'; box.dataset.rede = r + minha + geral;
  const t = el('div', 'txt');
  if (geral) t.append(el('b', '', `Ninguém por ${REDES[minha]}`), el('small', '', `Os outros devem estar no ${REDES[r]}`));
  else t.append(el('b', '', `Este servidor usa ${REDES[r]}`), el('small', '', `Você está em ${REDES[minha]}`));
  const b = el('button', 'btn pequeno primario', 'Usar'); b.type = 'button';
  box.append(icone('alerta'), t, b);
  box.dataset.dica = `Trocar para ${REDES[r]}`;
  box.onclick = () => usarRede(r);
  $('lista-pessoas').closest('.cheia').querySelector('.coluna-topo').before(box);
}
/** Troca o código: some quem não tem o mesmo, e o anúncio novo sai na hora. */
function mudarCodigoGrupo(c) {
  const novo = codigoGrupoValido(c);
  if (novo === eu.codigoGrupo) return;
  eu.codigoGrupo = novo;
  st.grupoDesde = performance.now();
  setTimeout(render, GRUPO_ESPERA + 500);
  st.presenca.clear();
  reconciliar();
  salvarEmBreve();
  anunciar();
  render();
}

const idFotoValido = (x) => (typeof x === 'string' && /^[0-9a-f]{8,16}$/.test(x) ? x : null);
function grupoValido(g) {
  if (!g || typeof g !== 'object') return null;
  const nome = texto(g.nome, 32).trim();
  const ts = Number(g.ts);
  if (!nome || !Number.isFinite(ts) || ts < 0 || ts > Date.now() + 86400000) return null;
  return { nome, ts, fotoId: idFotoValido(g.fotoId) };
}
/** O nome e a foto do grupo mais recentes que aparecerem na rede valem para todos. */
function adotarGrupo(g, p) {
  g = grupoValido(g);
  if (!g) return;
  if (g.ts > eu.grupo.ts && !eu.servidor?.nome) { // com o registro assinado, só ele muda o nome e a foto
    eu.grupo = g;
    if (!g.fotoId) eu.grupoFoto = null;
    salvarEmBreve();
    anunciar(); // repassa para quem ainda não tem
    renderGrupo();
  }
  // falta a foto do grupo: pede para quem anunciou
  if (eu.grupo.fotoId && g.fotoId === eu.grupo.fotoId && st.grupoFotoTem !== eu.grupo.fotoId && p?.porta && !st.fotosPedidas.has('g' + g.fotoId)) {
    st.fotosPedidas.add('g' + g.fotoId);
    enviarDireto(p.ip, p.porta, { tipo: 'pedir-foto-grupo', fotoId: g.fotoId });
    setTimeout(() => st.fotosPedidas.delete('g' + g.fotoId), 15000);
  }
}
async function idDaFoto(foto) {
  const hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(foto));
  return [...new Uint8Array(hash)].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function receberFotoGrupo(m) {
  const id = idFotoValido(m.fotoId), foto = texto(m.foto, 200000);
  if (!id || !fotoValida(foto)) return;
  const extra = eu.servidores.find((e) => e.fotoId === id && e.fotoTem !== id);
  if (id !== eu.grupo.fotoId && !extra) return;
  if ((await idDaFoto(foto)) !== id) return; // não é a foto anunciada
  if (extra) { extra.foto = foto; extra.fotoTem = id; salvarEmBreve(); renderGrupo(); render(); if (id !== eu.grupo.fotoId) return; }
  eu.grupoFoto = foto;
  st.grupoFotoTem = id;
  salvarEmBreve();
  renderGrupo();
}
function preencherFotoGrupo(box, nome, foto) {
  box.replaceChildren();
  if (foto) { const img = el('img'); img.src = foto; img.alt = ''; box.append(img); return; }
  const palavras = nome.split(/\s+/).filter(Boolean);
  box.textContent = (palavras.length > 1 ? palavras[0][0] + palavras[1][0] : nome.slice(0, 2)).toUpperCase();
}
function contagemGrupo() {
  const visiveis = [...st.presenca.values()].filter((p) => (p.status !== 'inv' || p.sala) && doServidor(p));
  const on = visiveis.length + 1;
  const emSala = visiveis.filter((p) => p.sala && !p.privada).length + (st.sala && !st.privada ? 1 : 0);
  return `${on} online${emSala ? ` · ${emSala} em sala` : ''}`;
}
function renderGrupo() {
  if (eu.grupoFoto && !st.grupoFotoTem && eu.grupo.fotoId) st.grupoFotoTem = eu.grupo.fotoId;
  const g = grupoAtual(), nome = g.nome, foto = g.foto;
  $('grupo-nome').textContent = nome;
  const chave = nome + '|' + (foto ? g.fotoId : '');
  if ($('grupo-foto')._chave !== chave) { $('grupo-foto')._chave = chave; preencherFotoGrupo($('grupo-foto'), nome, foto); }
  $('grupo-info').replaceChildren(el('i'), contagemGrupo());
}

// fotos de perfil: cada um anuncia só um "id" curto; quem não tem a foto pede direto ao dono
function pedirFoto(p) {
  if (!p.fotoId || st.fotos.has(p.fotoId) || st.fotosPedidas.has(p.fotoId) || !p.porta) return;
  st.fotosPedidas.add(p.fotoId);
  enviarDireto(p.ip, p.porta, { tipo: 'pedir-foto' });
  setTimeout(() => st.fotosPedidas.delete(p.fotoId), 15000); // tenta de novo depois, se não chegou
}
// banner do perfil: pedido só quando a gente ainda não tem (igual à foto)
function pedirBanner(p, placa = false) {
  st.banners ||= new Map(); st.bannersPedidos ||= new Set();
  const id = placa ? p.plId : p.bannerId; // a imagem da lista vem pelo mesmo caminho, com outro id
  if (!id || st.banners.has(id) || st.bannersPedidos.has(id) || !p.porta) return;
  st.bannersPedidos.add(id);
  enviarDireto(p.ip, p.porta, { tipo: 'pedir-banner', ...(placa && { placa: 1 }) });
  setTimeout(() => st.bannersPedidos.delete(id), 15000);
}
function receberBanner(m) {
  const id = texto(m.bannerId, 16), banner = texto(m.banner, 360000);
  if (!idFotoValido(id) || !bannerValido(banner)) return;
  // só o dono manda a própria imagem: um id de outra pessoa trocaria o banner dela para todo mundo daqui
  const dono = st.presenca.get(m.de);
  if (!dono || (id !== dono.bannerId && id !== dono.plId)) return;
  if ((st.banners ||= new Map()).get(id) === banner) return; // a mesma de novo: nada a fazer (nem gravar, nem redesenhar)
  trocarDoDono(st.banners, (st.bannerDe ||= new Map()), m.de + (id === dono.plId ? ':pl' : ''), id);
  st.banners.set(id, banner);
  if (m.placa !== 1 && typeof m.de === 'string' && m.de !== eu.id && !st.presenca.get(m.de)?.teste) invoke('foto_guardar', { dono: m.de + '-b', id, foto: banner, max: eu.maxFotos }).catch(() => {});
  render();
}
/** Uma imagem por pessoa na memória: a anterior sai quando chega a nova (quem trocava de foto toda hora enchia a memória). */
function trocarDoDono(mapa, donos, dono, id) {
  const antes = donos.get(dono);
  if (antes && antes !== id && antes !== eu.fotoId && antes !== eu.bannerId) mapa.delete(antes);
  donos.set(dono, id);
}
function receberFoto(m) {
  const id = texto(m.fotoId, 16), foto = texto(m.foto, 200000);
  if (!id || !fotoValida(foto)) return;
  if (st.presenca.get(m.de)?.fotoId !== id) return; // só a foto que o próprio dono anuncia
  if (st.fotos.get(id) === foto) return;
  trocarDoDono(st.fotos, (st.fotoDe ||= new Map()), m.de, id);
  st.fotos.set(id, foto);
  // uma foto por pessoa no disco (a nova substitui a antiga): continua aparecendo quando ela sair
  if (typeof m.de === 'string' && m.de !== eu.id && !st.presenca.get(m.de)?.teste) invoke('foto_guardar', { dono: m.de, id, foto, max: eu.maxFotos }).catch(() => {});
  render();
}
/** Ao abrir: as fotos guardadas de quem já passou pelo grupo (para a lista de offline e as conversas). */
async function carregarFotosGuardadas() {
  // todas de uma vez (antes era uma por uma)
  await Promise.all(Object.entries(eu.conhecidos).filter(([, c]) => c.fotoId && !st.fotos.has(c.fotoId)).map(async ([dono, c]) => {
    const f = await invoke('foto_ler', { dono }).catch(() => null);
    if (f?.id === c.fotoId && fotoValida(f.foto)) st.fotos.set(c.fotoId, f.foto);
  }));
  st.banners ||= new Map();
  await Promise.all(Object.entries(eu.conhecidos).filter(([, c]) => c.bannerId && !st.banners.has(c.bannerId)).map(async ([dono, c]) => {
    const f = await invoke('foto_ler', { dono: dono + '-b' }).catch(() => null);
    if (f?.id === c.bannerId && bannerValido(f.foto)) st.banners.set(c.bannerId, f.foto);
  }));
  render();
}

// ids que viram chave de objeto (eu.conhecidos[id]...): esses trocariam o protótipo do objeto
const ID_PROIBIDO = new Set(['__proto__', 'constructor', 'prototype']);
function aoReceberPresenca({ ip, dados: d }) {
  if (!d || typeof d.id !== 'string' || d.id.length > 64 || d.id === eu.id || ID_PROIBIDO.has(d.id)) return;
  st.caiu.delete(d.id);
  if (d.saiu) {
    if (st.presenca.get(d.id)?.ip !== ip) return; // só a própria pessoa avisa que saiu
    st.presenca.delete(d.id);
    reconciliar();
    render();
    return;
  }
  const v6 = ip.includes(':'), tipo = v6 ? 'v6' : caminhoDe(ip) === 'internet' ? 'v4' : 'vpn';
  // cada um escolhe o caminho em Rede > Conexão: o outro caminho nem aparece
  if ((eu.conexao === 'ipv6' && tipo !== 'v6') || (eu.conexao === 'radmin' && tipo !== 'vpn') || (eu.conexao === 'meuip' && tipo !== 'v4')) return;
  const antes = st.presenca.get(d.id);
  // alguém anunciando o id de outra pessoa (que está online, de outro IP): ignora até a pessoa sumir da lista
  // (antes de aprender o endereço: senão o endereço falso ficava guardado e era passado aos outros)
  if (antes && antes.ip !== ip && Date.now() - antes.visto < 12000) return;
  if (tipo !== 'vpn') aprenderEndereco(d.id, ip, Number(d.porta) | 0, !!d.teste);
  if (tipo !== 'vpn' && Array.isArray(d.viz)) aprenderVizinhos(d.viz);
  if (!antes) responderNovato();
  if (d.srv) receberServidor(d.srv).catch(() => {});
  if (d.srvx) receberServidor(d.srvx).catch(() => {});
  const p = {
    id: d.id, ip, porta: Number(d.porta) | 0,
    nome: texto(d.nome, 32) || 'Sem nome', cor: corValida(d.cor),
    sala: texto(d.sala, 64) || null, salaNome: texto(d.salaNome, 40), privada: !!d.privada,
    mudo: !!d.mudo, surdo: !!d.surdo, transmitindo: !!d.transmitindo, visto: Date.now(),
    fotoId: idFotoValido(d.fotoId), status: STATUS[d.status] ? d.status : 'disp', bio: texto(d.bio, 80).trim(), teste: !!d.teste, formato: formatoValido(d.formato), semCor: d.semCor === true, semBorda: d.semBorda === true, gn: gradValido(d.gn), gnx: gnxValido(d.gnx), gp: gradValido(d.gp), mo: molduraValida(d.mo), fn: fonteValida(d.fn), nct: corFxValida(d.nct), nsb: corFxValida(d.nsb), ef: efeitoValido(d.ef), sm: texto(d.sm, 190).trim(), pr: texto(d.pr, 24).trim(), eb: bolhaValida(d.eb), bp: bolhaPersValida(d.bp), bannerId: idFotoValido(d.bannerId), pl: d.pl === 1, plId: d.pl === 1 ? idFotoValido(d.plId) : null, dg: Number.isInteger(d.dg) && d.dg > 18000 && d.dg <= Date.now() / 864e5 + 1 ? d.dg : 0, hl: Number.isInteger(d.hl) && d.hl > 0 && d.hl < 1e5 ? d.hl : 0, ...atividadeDaPresenca(d, antes), ver: /^\d+\.\d+\.\d+$/.test(d.ver || '') ? d.ver : 'bio' in d ? '1.1.0' : '', // 1.1.0 a 1.1.2 não mandavam a versão, mas já mandavam a bio
  };
  // início da chamada da sala (a partir de "há N segundos"); pequenas diferenças não mexem no valor
  const seg = Number(d.chSeg);
  if (p.sala && Number.isFinite(seg) && seg >= 0 && seg < 30 * 86400) {
    const ini = Date.now() - seg * 1000;
    // anúncio atrasado só faz o início parecer mais tarde: fica com o mais cedo já visto (mesma chamada)
    p.chInicio = antes?.sala === p.sala && antes.chInicio ? Math.min(antes.chInicio, ini) : ini;
    // na mesma sala que eu: a chamada começou quando o primeiro entrou
    if (p.sala === st.sala && st.chInicio && p.chInicio < st.chInicio) st.chInicio = p.chInicio;
  }
  p.srvs = (Array.isArray(d.srvs) ? d.srvs : []).filter(idServidorOk).slice(0, SERVIDORES_MAX);
  p.salaSrv = idServidorOk(d.salaSrv) ? d.salaSrv : undefined;
  p.prv = p.transmitindo && typeof d.prv === 'string' && /^[a-z0-9]{6,12}$/.test(d.prv) ? d.prv : undefined;
  p.srvd = {};
  for (const id of p.srvs) if (tsValido(Number(d.srvd?.[id]))) p.srvd[id] = Number(d.srvd[id]);
  for (const e of eu.servidores) {
    if (!p.srvs.includes(e.id)) continue;
    if (!d.teste && !e.vistos.includes(p.id)) { e.vistos = [...e.vistos, p.id].slice(-200); salvarEmBreve(); }
    // falta a foto do servidor: pede a um membro
    if (e.fotoId && e.fotoTem !== e.fotoId && p.porta && !st.fotosPedidas.has('g' + e.fotoId)) {
      const k = 'g' + e.fotoId; st.fotosPedidas.add(k); enviarDireto(ip, p.porta, { tipo: 'pedir-foto-grupo', fotoId: e.fotoId });
      setTimeout(() => st.fotosPedidas.delete(k), 15000); // não chegou: pede de novo a outro membro
    }
  }
  p.chegou = antes ? antes.chegou || 0 : performance.now() > 20000 ? Date.now() : 0;
  p.pk = typeof d.pk === 'string' && d.pk.length <= 120 ? d.pk : null;
  p.cf = d.cf === 1 && !!p.pk;
  if (d.teste && typeof lembrarChave === 'function') lembrarChave(d.id, p.pk, null); // cópias de teste: só na memória
  if (!st.presenca.size) performance.mark('1o-online');
  st.presenca.set(d.id, p);
  // avisar quando ficar online: chegou agora (não na abertura do app) ou saiu do Invisível; quem está invisível não aparece
  if (!d.teste && p.status !== 'inv' && (antes ? antes.status === 'inv' : p.chegou)) avisarSeOnline(p);
  verPacotes(d.xp, p);
  if (d.teste) esquecerTeste(d.id); else lembrarPessoa(p);
  if (d.vd && typeof d.vd === 'object' && !Array.isArray(d.vd)) lerTestemunho(d);
  receberTags(d);
  pedirFoto(p);
  pedirBanner(p); pedirBanner(p, true);
  adotarGrupo(d.grupo, p);
  if (d.salas) adotarNomesSalas(d.salas);
  const mudou = !antes || ['sala', 'nome', 'cor', 'mudo', 'surdo', 'transmitindo', 'porta', 'fotoId', 'status', 'bio', 'formato', 'semCor', 'semBorda', 'salaSrv', 'prv', 'pl', 'plId', 'bannerId', 'jogo', 'musica', 'musCapa'].some((k) => antes[k] !== p[k]) || antes.srvs.join() !== p.srvs.join();
  if (mudou) { reconciliar(); render(); }
}

// ------------------------------------------------------------ nomes das salas (valem para o grupo todo; vale o mais recente)
function nomesSalasValidos(o) {
  if (!o || typeof o !== 'object') return null;
  const ts = Number(o.ts);
  if (!Number.isFinite(ts) || ts < 0 || ts > Date.now() + 86400000) return null;
  const nomes = {};
  for (const [id, n] of Object.entries(o.nomes || {}).slice(0, 40)) {
    const nome = texto(n, 32).trim();
    if (typeof id === 'string' && id.length <= 64 && nome) nomes[id] = nome;
  }
  return { ts, nomes };
}
const nomeDaSala = (id, padrao) => eu.nomesSalas.nomes[id] || padrao;
function adotarNomesSalas(o) {
  o = nomesSalasValidos(o);
  if (!o || o.ts <= eu.nomesSalas.ts) return;
  eu.nomesSalas = o;
  if (st.sala && !st.privada && o.nomes[st.sala]) st.salaNome = o.nomes[st.sala];
  salvarEmBreve();
  anunciar(); // repassa para quem ainda não tem
  render();
}
function renomearSala(s, nome) {
  nome = texto(nome, 32).trim();
  if (!nome || nome === s.nome || !s.fixo) return;
  publicarServidor((x) => { const c = x.canais.find((k) => k.id === s.id); if (c) c.nome = nome; }, ['renomeou', s.nome, nome]).then((ok) => ok && registrar('info', 'canal renomeado'));
}

// ------------------------------------------------------------ servidor: dono, cargos, canais, nome e foto
// Tudo o que é do servidor vai num registro só, assinado por quem mexeu (chave de assinatura.js); todo mundo repassa no
// anúncio e vale o mais recente que confere. O dono nunca muda. Os cargos (e quem tem cada um) só o dono mexe: vão com a
// assinatura dele à parte (cg), assim quem esteve offline consegue conferir a permissão de quem fez a última mudança.
// O "Geral" de antes da 1.3 começa com os três canais de sempre (CANAIS_FIXOS); servidor novo nasce sem nenhum.
const DONO_GERAL = '32d6007a-6fc4-41c2-a14e-9d1a5ac978a4'; // o dono do projeto
const CANAIS_MAX = 30, CARGOS_MAX = 10, APELIDOS_MAX = 60;
const PERMISSOES = { canais: 'Gerenciar canais', servidor: 'Editar o servidor', mover: 'Mover e tirar da sala', auditoria: 'Ver o registro de auditoria', apelidos: 'Mudar apelidos', expulsar: 'Expulsar e banir' };
const textoServidor = (s) => JSON.stringify(s.id
  ? ['rvc-srv3', s.id, s.rede, s.criado, s.ts, s.por, s.dono, s.nome, s.fotoId, s.canais, s.hist, s.cg, s.ap || null, s.ban || null, s.exp || null, !!s.fim]
  // (1.3.2) o Geral também tem banidos e tirados da lista: vão no fim, só quando existem (o texto de antes continua igual)
  : ['rvc-srv', s.ts, s.por, s.dono, s.nome, s.fotoId, s.canais, s.hist, s.cg, ...(s.ap || s.ban || s.exp ? [s.ap || null] : []), ...(s.ban || s.exp ? [s.ban || null, s.exp || null] : [])]);
const textoCargos = (cg) => JSON.stringify(['rvc-cargos', cg.ts, cg.cargos, cg.membros]);
// registro de auditoria: cada mudança vai junto, assinada (as últimas HIST_MAX); cada PC guarda até AUDIT_MAX
const HIST_MAX = 12, AUDIT_MAX = 300, ACOES = ['criou', 'renomeou', 'excluiu', 'grupo', 'foto', 'cargo+', 'cargo-', 'cargo~', 'deu', 'tirou', 'apelido', 'ordem', 'servidor', 'rede', 'expulsou', 'baniu', 'desbaniu', 'fim', 'moveu', 'tirou-sala'];
// (1.3.2) ação que esta versão não conhece passa do mesmo jeito: filtrar mudava o texto assinado e o registro inteiro era recusado
const acaoOk = (a) => typeof a === 'string' && /^[a-z][a-z+~-]{0,15}$/.test(a);
const entradasValidas = (h) => (Array.isArray(h) ? h : []).filter((e) => Array.isArray(e) && tsValido(Number(e[0])) && typeof e[1] === 'string' && e[1].length <= 64 && acaoOk(e[2]))
  .map((e) => [Number(e[0]), e[1], e[2], texto(e[3], 32), texto(e[4], 32)]);
const histValido = (h) => entradasValidas(Array.isArray(h) ? h.slice(-HIST_MAX) : []);
function juntarAuditoria(hist, dono = eu) {
  const chave = (e) => e[0] + e[1] + e[2];
  const ja = new Set(dono.auditoria.map(chave));
  const novos = hist.filter((e) => !ja.has(chave(e)));
  if (novos.length) dono.auditoria = [...dono.auditoria, ...novos].sort((a, b) => a[0] - b[0]).slice(-AUDIT_MAX);
}
const idOk = (x) => typeof x === 'string' && x.length > 0 && x.length <= 64 && !ID_PROIBIDO.has(x);
function cargosValidos(o) {
  if (!o || typeof o !== 'object' || !tsValido(Number(o.ts)) || typeof o.sig !== 'string' || o.sig.length > 200) return null;
  const cargos = (Array.isArray(o.cargos) ? o.cargos : []).slice(0, CARGOS_MAX)
    .filter((c) => c && typeof c.id === 'string' && /^[\w-]{1,20}$/.test(c.id) && texto(c.nome, 24).trim())
    .map((c) => ({ id: c.id, nome: texto(c.nome, 24).trim(), cor: corValida(c.cor), p: (Array.isArray(c.p) ? c.p : []).filter((x) => x in PERMISSOES) }));
  const membros = {};
  for (const [id, l] of Object.entries(o.membros && typeof o.membros === 'object' ? o.membros : {}).slice(0, 200)) {
    const ok = (Array.isArray(l) ? l : []).filter((c) => cargos.some((k) => k.id === c));
    if (idOk(id) && ok.length) membros[id] = ok;
  }
  return { ts: Number(o.ts), cargos, membros, sig: o.sig };
}
function servidorValido(o) {
  if (!o || typeof o !== 'object') return null;
  const ts = Number(o.ts);
  if (!tsValido(ts) || !idOk(o.por) || !idOk(o.dono) || typeof o.sig !== 'string' || o.sig.length > 200) return null;
  if (o.id !== undefined && !idServidorOk(o.id)) return null;
  const canais = (Array.isArray(o.canais) ? o.canais : []).slice(0, CANAIS_MAX)
    .filter((c) => c && typeof c.id === 'string' && /^[\w-]{1,40}$/.test(c.id) && texto(c.nome, 32).trim())
    .map((c) => ({ id: c.id, nome: texto(c.nome, 32).trim() }));
  let ap;
  if (o.ap && typeof o.ap === 'object') {
    ap = {};
    for (const [id, n] of Object.entries(o.ap).slice(0, APELIDOS_MAX)) if (idOk(id) && texto(n, 32).trim()) ap[id] = texto(n, 32).trim();
  }
  const s = { ts, por: o.por, dono: o.dono, nome: texto(o.nome, 32).trim() || null, fotoId: idFotoValido(o.fotoId), canais, hist: histValido(o.hist), cg: o.cg ? cargosValidos(o.cg) : null, ap, sig: o.sig };
  const ban = (Array.isArray(o.ban) ? o.ban : []).filter(idOk).slice(0, 100);
  if (ban.length) s.ban = ban;
  const exp = {};
  for (const [id, t] of Object.entries(o.exp && typeof o.exp === 'object' && !Array.isArray(o.exp) ? o.exp : {}).slice(0, 100)) if (idOk(id) && tsValido(Number(t))) exp[id] = Number(t);
  if (Object.keys(exp).length) s.exp = exp;
  if (o.id) {
    Object.assign(s, { id: o.id, rede: Object.hasOwn(REDES, o.rede) ? o.rede : 'radmin', criado: tsValido(Number(o.criado)) ? Number(o.criado) : ts });
    if (o.fim === true) s.fim = true;
  }
  return s;
}

// ---- vários servidores: o "Geral" de sempre (o registro em eu.servidor, a rede toda) e os criados na 1.3 (eu.servidores),
// cada um com id próprio. Num servidor criado só aparece quem entrou pelo convite (anuncia o id em srvs).
const SERVIDORES_MAX = 10, BARRA_MAX = 3;
const REDES = { radmin: 'Radmin VPN', tailscale: 'Tailscale', ipv6: 'IPv6 da internet', meuip: 'IP público' };
const REDES_PRONTAS = Object.keys(REDES);
const idServidorOk = (x) => typeof x === 'string' && /^v-[0-9a-f]{12}$/.test(x);
function servidoresValidos(l) {
  return (Array.isArray(l) ? l : []).filter((e) => e && idServidorOk(e.id) && idOk(e.dono)).slice(0, SERVIDORES_MAX).map((e) => {
    const rec = servidorValido(e.rec);
    return { id: e.id, dono: e.dono, nome: texto(e.nome, 32).trim() || 'Servidor', rede: Object.hasOwn(REDES, e.rede) ? e.rede : 'radmin',
      rec: rec && rec.id === e.id && rec.dono === e.dono ? rec : null, foto: fotoValida(e.foto) ? e.foto : null, fotoId: idFotoValido(e.fotoId), fotoTem: fotoValida(e.foto) ? idFotoValido(e.fotoTem) : null,
      auditoria: entradasValidas(e.auditoria).slice(-AUDIT_MAX), entrou: tsValido(Number(e.entrou)) ? Number(e.entrou) : 0, vistos: (Array.isArray(e.vistos) ? e.vistos : []).filter(idOk).slice(-200) };
  });
}
const srvExtra = (id) => eu.servidores.find((e) => e.id === id) || null;
const noGeral = () => st.srv === 'geral';
/** O registro assinado do servidor aberto (null: ninguém mexeu ainda). */
const recAtual = () => (noGeral() ? eu.servidor : srvExtra(st.srv)?.rec || null);
const donoServidor = () => (noGeral() ? eu.servidor?.dono || DONO_GERAL : srvExtra(st.srv)?.dono);
/** Nome e foto do servidor aberto. */
function grupoAtual() {
  if (noGeral()) return { nome: eu.grupo.nome || GRUPO_PADRAO, fotoId: eu.grupo.fotoId || null, foto: eu.grupoFoto && st.grupoFotoTem === eu.grupo.fotoId ? eu.grupoFoto : null };
  const e = srvExtra(st.srv);
  return { nome: e?.nome || 'Servidor', fotoId: e?.fotoId || null, foto: e?.foto && e.fotoTem === e.fotoId ? e.foto : null };
}
const auditoriaAtual = () => (noGeral() ? eu.auditoria : srvExtra(st.srv)?.auditoria || []);
/** Ids dos servidores para a barra: os fixados primeiro, até 3. */
function servidoresDaBarra() {
  const todos = ['geral', ...eu.servidores.map((e) => e.id)];
  return [...new Set([...eu.barraSrvs.filter((x) => todos.includes(x)), ...todos])].slice(0, BARRA_MAX);
}
/** Essa pessoa é do servidor aberto? (no Geral, todo mundo da rede) */
function doServidor(p, srv = st.srv) {
  if (p.eu || p.id === eu.id) return true;
  if (srv === 'geral') return !eu.servidor?.ban?.includes(p.id); // no Geral é a rede toda, menos quem foi banido
  if (!Array.isArray(p.srvs) || !p.srvs.includes(srv)) return false;
  const rec = srvExtra(srv)?.rec;
  // banido, ou expulso e ainda não entrou de novo pelo convite
  return !(rec?.ban?.includes(p.id) || (rec?.exp?.[p.id] && (p.srvd?.[srv] || 0) < rec.exp[p.id]));
}
/** Banido no servidor (o Geral ou um criado)? */
const banidoNoServidor = (id, srv) => !!(srv === 'geral' ? eu.servidor : srvExtra(srv)?.rec)?.ban?.includes(id);
/** De qual servidor é esse canal (pelo id)? */
const servidorDoCanal = (cid) => eu.servidores.find((e) => e.rec?.canais.some((c) => c.id === cid))?.id || 'geral';

const cargosDe = (id, cg = recAtual()?.cg) => (cg?.membros[id] || []).map((c) => cg.cargos.find((k) => k.id === c)).filter(Boolean);
/** Essa pessoa pode? (o dono pode tudo) */
/** pode(), mas num servidor que não é o que está à vista. */
function podeNoServidor(srv, perm, id = eu.id) { const v = st.srv; st.srv = srv; try { return pode(perm, id); } finally { st.srv = v; } }
const pode = (perm, id = eu.id, cg, dono = donoServidor()) => !!id && (id === dono || cargosDe(id, cg).some((c) => c.p.includes(perm)));
const podeGerenciar = (id = eu.id) => pode('canais', id);
const souDono = () => eu.id === donoServidor();
// hierarquia o dono acima de todos; depois o cargo mais alto da lista (o primeiro); sem cargo, embaixo
const nivel = (id, cg = recAtual()?.cg, dono = donoServidor()) => (id === dono ? -1 : Math.min(Infinity, ...cargosDe(id, cg).map((c) => cg.cargos.indexOf(c))));
/** por pode mudar o apelido de alvo neste servidor? O próprio sempre; o do dono, só ele; dos outros, com Mudar apelidos e acima deles. */
/** por pode expulsar/banir alvo? Só quem tem Expulsar e banir e está acima; o dono, ninguém. */
const podeExpulsar = (por, alvo, cg = recAtual()?.cg, dono = donoServidor()) => alvo !== dono && por !== alvo && pode('expulsar', por, cg, dono) && nivel(por, cg, dono) < nivel(alvo, cg, dono);
const podeApelidar = (por, alvo, cg = recAtual()?.cg, dono = donoServidor()) => por === alvo || (alvo !== dono && pode('apelidos', por, cg, dono) && nivel(por, cg, dono) < nivel(alvo, cg, dono));
/** Nome desta pessoa no servidor (o apelido, se tiver). */
const nomeNoServidor = (id, nome) => recAtual()?.ap?.[id] || nome;
/** Cor do cargo mais alto (vale quando a pessoa não escolheu cor no nome). */
const corDoCargo = (id) => { const cg = recAtual()?.cg, l = cargosDe(id); return l.length ? cg.cargos[Math.min(...l.map((c) => cg.cargos.indexOf(c)))].cor : null; };
/** Algo para fazer nas Configurações do servidor? */
const podeAlgoNoServidor = () => souDono() || Object.keys(PERMISSOES).some((p) => pode(p));
function canaisServidor() {
  if (!noGeral()) return recAtual()?.canais || [];
  return eu.servidor ? eu.servidor.canais : CANAIS_FIXOS.map((c) => ({ id: c.id, nome: nomeDaSala(c.id, c.nome) }));
}

/** Muda o servidor aberto: assina e manda para todo mundo. mudar(s) recebe a cópia; cargos = true quando mexe nos cargos (só o dono). */
async function publicarServidor(mudar, evento, cargos = false, livre = false) {
  if (cargos ? !souDono() : !livre && !podeAlgoNoServidor()) return false;
  if (!minhaChave) await prepararAssinatura();
  if (!minhaChave) { aviso('Falha ao assinar. Tente de novo.', true); return false; }
  const ant = recAtual(), g = grupoAtual(), extra = srvExtra(st.srv);
  const s = { ts: Math.max(Date.now(), (ant?.ts || 0) + 1), por: eu.id, dono: donoServidor(), nome: ant?.nome || g.nome || null, fotoId: ant ? ant.fotoId : g.fotoId || null,
    canais: canaisServidor().map((c) => ({ ...c })), cg: ant?.cg ? structuredClone(ant.cg) : null, ap: ant?.ap ? { ...ant.ap } : undefined };
  if (extra) Object.assign(s, { id: extra.id, rede: ant?.rede || extra.rede, criado: ant?.criado || s.ts });
  Object.assign(s, { ban: ant?.ban ? [...ant.ban] : undefined, exp: ant?.exp ? { ...ant.exp } : undefined });
  if (cargos) s.cg ||= { ts: 0, cargos: [], membros: {} };
  mudar(s);
  // assina exatamente o que os outros vão aceitar: passou do limite, quem recebe cortaria e a assinatura não bateria
  if ((s.ban?.length || 0) > 100) { aviso('Limite de banidos atingido.', true); return false; }
  if (Object.keys(s.ap || {}).length > APELIDOS_MAX) { aviso('Limite de apelidos atingido.', true); return false; }
  if (s.exp && Object.keys(s.exp).length > 100) s.exp = Object.fromEntries(Object.entries(s.exp).sort((x, y) => y[1] - x[1]).slice(0, 100)); // sai a expulsão mais antiga
  const n = servidorValido({ ...s, hist: [], sig: '', cg: s.cg ? { ...s.cg, ts: Date.now(), sig: '' } : null });
  if (!n) { aviso('Falha ao salvar. Tente de novo.', true); return false; }
  Object.assign(s, { nome: n.nome, fotoId: n.fotoId, canais: n.canais, ap: n.ap, ban: n.ban, exp: n.exp });
  if (s.cg && n.cg) s.cg = { ts: s.cg.ts, cargos: n.cg.cargos, membros: n.cg.membros };
  s.canais = s.canais.slice(0, CANAIS_MAX);
  if (s.ap && !Object.keys(s.ap).length) s.ap = undefined;
  if (s.ban && !s.ban.length) s.ban = undefined;
  if (s.exp && !Object.keys(s.exp).length) s.exp = undefined;
  if (cargos) {
    s.cg.ts = Math.max(Date.now(), s.cg.ts + 1);
    s.cg.sig = b64(new Uint8Array(await crypto.subtle.sign(ASSIN, minhaChave, new TextEncoder().encode(textoCargos(s.cg)))));
  }
  // evento: uma entrada ['acao', a, b] ou várias [[...], [...]] (nome e foto trocados juntos, por exemplo)
  const eventos = !evento ? [] : Array.isArray(evento[0]) ? evento : [evento];
  s.hist = histValido([...(ant?.hist || []), ...eventos.map((e) => [s.ts, eu.id, ...e])]);
  s.sig = b64(new Uint8Array(await crypto.subtle.sign(ASSIN, minhaChave, new TextEncoder().encode(textoServidor(s)))));
  adotarServidor(s);
  return true;
}
async function assinaturaConfere(id, sig, txt) {
  const k = await chaveDe(id).catch(() => null);
  if (!k) return null; // ainda sem a chave dessa pessoa: volta no próximo anúncio
  try { return await crypto.subtle.verify(ASSIN, k, deb64(sig), new TextEncoder().encode(txt)); } catch { return false; }
}
/** Servidor que chegou num anúncio: só vale se é de um servidor meu, mais novo, do mesmo dono e assinado por quem tem permissão para o que mudou. */
async function receberServidor(o) {
  const s = servidorValido(o);
  if (!s) return;
  const extra = s.id ? srvExtra(s.id) : null;
  if (s.id && !extra) return; // servidor de que não sou membro
  const ant = extra ? extra.rec : eu.servidor, dono = extra ? extra.dono : eu.servidor?.dono || DONO_GERAL;
  if (s.ts <= (ant?.ts || 0) || s.dono !== dono) return;
  // cargos: assinados pelo dono e nunca mais velhos que os que já temos
  if (s.cg && (s.cg.ts < (ant?.cg?.ts || 0) || !(await assinaturaConfere(s.dono, s.cg.sig, textoCargos(s.cg))))) return;
  if (!s.cg && ant?.cg) return;
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const antCanais = extra ? ant?.canais || [] : eu.servidor ? eu.servidor.canais : CANAIS_FIXOS.map((c) => ({ id: c.id, nome: nomeDaSala(c.id, c.nome) }));
  const antNome = ant?.nome ?? (extra ? extra.nome : eu.grupo.nome), antFoto = ant ? ant.fotoId : (extra ? extra.fotoId : eu.grupo.fotoId) || null;
  const precisa = [];
  if (!igual(s.canais, antCanais)) precisa.push('canais');
  if (s.nome !== antNome || s.fotoId !== antFoto || (extra && ant && s.rede !== ant.rede)) precisa.push('servidor');
  if (s.por !== s.dono && precisa.length && (!s.cg || precisa.some((p) => !pode(p, s.por, s.cg, dono)))) return;
  // apelidos: cada um que mudou tem que ser permitido a quem assinou
  const apA = ant?.ap || {}, apN = s.ap || {};
  for (const id of new Set([...Object.keys(apA), ...Object.keys(apN)])) if (apA[id] !== apN[id] && !podeApelidar(s.por, id, s.cg, dono)) return;
  {
    // excluir o servidor: só o dono; banir/expulsar (e desbanir): quem pode, só em quem está abaixo (vale no Geral também)
    if (s.fim && s.por !== dono) return;
    if (s.por !== dono && (ant?.ban || []).includes(s.por)) return; // banido não muda mais nada
    const banA = new Set(ant?.ban || []), banN = new Set(s.ban || []), expA = ant?.exp || {}, expN = s.exp || {};
    const mexidos = new Set([...[...banA].filter((x) => !banN.has(x)), ...[...banN].filter((x) => !banA.has(x)), ...Object.keys(expN).filter((x) => expN[x] !== expA[x]), ...Object.keys(expA).filter((x) => !(x in expN))]);
    for (const id of mexidos) if (!podeExpulsar(s.por, id, s.cg, dono)) return;
  }
  // auditoria: a entrada desta mudança (mesmo ts) tem que ser de quem assinou, e nada do futuro
  if (s.hist.some((e) => e[0] > s.ts || (e[0] === s.ts && e[1] !== s.por))) return;
  if (!(await assinaturaConfere(s.por, s.sig, textoServidor(s)))) return;
  if (s.ts > ((extra ? extra.rec : eu.servidor)?.ts || 0)) adotarServidor(s);
}
function adotarServidor(s) {
  const extra = s.id ? srvExtra(s.id) : null;
  if (s.id && !extra) return;
  const ant = extra ? extra.rec : eu.servidor;
  const antCanais = ant ? ant.canais : extra ? [] : CANAIS_FIXOS;
  const sumiram = antCanais.filter((c) => !s.canais.some((k) => k.id === c.id));
  if (extra && (s.fim || s.ban?.includes(eu.id) || (s.exp?.[eu.id] && extra.entrou < s.exp[eu.id]))) {
    const motivo = s.fim ? `O ${extra.nome} foi excluído.` : s.ban?.includes(eu.id) ? `Você foi banido do ${extra.nome}.` : `Você foi expulso do ${extra.nome}.`;
    if (s.fim) guardarFim(s);
    removerServidor(extra.id, sumiram.concat(ant?.canais || []), extra.dono !== eu.id || !s.fim ? motivo : '');
    return;
  }
  if (extra) {
    extra.rec = s; extra.rede = s.rede;
    if (s.nome) extra.nome = s.nome;
    if (s.fotoId !== extra.fotoId) { extra.fotoId = s.fotoId; if (!s.fotoId) extra.foto = null; }
    juntarAuditoria(s.hist, extra);
  } else {
    eu.servidor = s;
    juntarAuditoria(s.hist, eu);
    // nome e foto: os do registro assinado valem (o "grupo" de antes continua indo no anúncio, para as versões antigas)
    if (s.nome && (s.nome !== eu.grupo.nome || s.fotoId !== (eu.grupo.fotoId || null))) {
      eu.grupo = { nome: s.nome, ts: Math.max(eu.grupo.ts + 1, s.ts), fotoId: s.fotoId };
      if (!s.fotoId) eu.grupoFoto = null;
    }
  }
  for (const c of sumiram) canalSumiu(c);
  // quem acabou de ser banido sai da sala em que eu estou (neste servidor)
  if (st.sala && !st.privada && (st.salaSrv || 'geral') === (s.id || 'geral')) for (const id of s.ban || []) if (st.pares.has(id)) fecharPar(id, true);
  if (!extra && s.ban?.includes(eu.id) && !(ant?.ban || []).includes(eu.id)) {
    if (st.sala && !st.privada && (st.salaSrv || 'geral') === 'geral') sairSala();
    aviso(`Você foi banido do ${s.nome || eu.grupo.nome || GRUPO_PADRAO}.`);
  }
  const atual = st.sala && !st.privada && s.canais.find((c) => c.id === st.sala);
  if (atual) st.salaNome = atual.nome;
  if (typeof renderGrupo === 'function') renderGrupo();
  salvarEmBreve(); anunciar(); render();
  if ($('dlg-servidor')?.open) renderCfgServidor();
}
/** Servidor excluído (ou fui expulso/banido): sai da voz, apaga as conversas dos canais e some da barra. */
function removerServidor(id, canais, msg) {
  if (st.salaSrv === id) sairSala();
  for (const c of new Map(canais.map((c) => [c.id, c])).values()) {
    convs.delete('s:' + c.id);
    invoke('conversa_apagar', { conv: 's:' + c.id }).catch(() => {});
  }
  eu.servidores = eu.servidores.filter((e) => e.id !== id);
  if (eu.pacotes) delete eu.pacotes[id];
  eu.barraSrvs = eu.barraSrvs.filter((x) => x !== id);
  eu.srvsFixos = eu.srvsFixos.filter((x) => x !== id);
  if (st.srv === id) trocarServidor('geral');
  if (msg) aviso(msg);
  salvarEmBreve(); anunciar(); render();
}
/** O registro do servidor excluído continua indo nos anúncios por 30 dias: quem estava offline fica sabendo. */
function guardarFim(s) {
  eu.srvsFim = [...eu.srvsFim.filter((f) => f.rec.id !== s.id), { rec: s, ate: Date.now() + 30 * 86400000 }].slice(-10);
}
/** Canal excluído: sai da voz, a conversa e os anexos dele são apagados deste PC e o chat mostra o aviso. */
function canalSumiu(c) {
  st.canaisFora.add(c.id);
  convs.delete('s:' + c.id);
  invoke('conversa_apagar', { conv: 's:' + c.id }).then((b) => registrar('info', `canal excluído (${Math.round(b / 1024)} KB liberados)`)).catch((e) => registrar('aviso', 'apagar canal: ' + e));
  if (st.sala === c.id) { sairSala(); st.dm = null; st.verSala = { id: c.id, nome: c.nome }; }
}
async function excluirCanal(s) {
  if (!podeGerenciar()) return;
  if (!(await confirmar(`Excluir ${s.nome}?`, 'Some para todos, com a conversa e os arquivos.', 'Excluir'))) return;
  await publicarServidor((x) => { x.canais = x.canais.filter((c) => c.id !== s.id); }, ['excluiu', s.nome]);
}
async function criarCanal(nome, entrar = true) {
  nome = texto(nome, 32).trim();
  if (!nome || !podeGerenciar()) return;
  const id = 'c-' + crypto.randomUUID().slice(0, 8);
  if (await publicarServidor((x) => x.canais.push({ id, nome }), ['criou', nome]) && entrar) entrarSala(id, nome);
}
function abrirRenomear(s) {
  pedirNome('Renomear sala', s.nome, (v) => renomearSala(s, v));
}
/** A caixinha de um campo só (renomear sala, apelido). Vazio vale (tira o apelido). */
function pedirNome(titulo, valor, aoSalvar, dica = '') {
  const d = $('dlg-renomear');
  d.querySelector('h2').textContent = titulo;
  $('inp-renomear').value = valor; $('inp-renomear').placeholder = dica;
  d.onclose = () => { if (d.returnValue === 'ok') aoSalvar($('inp-renomear').value.trim()); };
  d.showModal();
  setTimeout(() => $('inp-renomear').select(), 50);
}

/** Sala que aparece em algum dos meus servidores (mensagem de outra não fica guardada). */
function salaConhecida(id) {
  if (eu.servidores.some((e) => e.rec?.canais.some((c) => c.id === id))) return true;
  const v = st.srv; st.srv = 'geral';
  try { return salasVisiveis().some((s) => s.id === id); } finally { st.srv = v; }
}
function salasVisiveis() {
  const m = new Map();
  for (const c of canaisServidor()) m.set(c.id, { id: c.id, nome: c.nome, fixo: true, membros: [] });
  const todos = [...st.presenca.values()];
  if (st.sala) todos.push({ id: eu.id, eu: true, nome: eu.nome, cor: eu.cor, sala: st.sala, salaNome: st.salaNome, privada: st.privada, mudo: st.mudo, surdo: st.surdo, transmitindo: transmitindo(), salaSrv: st.salaSrv });
  for (const p of todos) {
    if (!p.sala || p.privada || st.canaisFora.has(p.sala)) continue; // (quem tem versão antiga pode continuar num excluído)
    // cada sala no seu servidor: nos criados, só os canais dele; no Geral, o que não é de um criado
    if (noGeral() ? p.salaSrv : !m.has(p.sala)) continue;
    if (!m.has(p.sala)) m.set(p.sala, { id: p.sala, nome: nomeDaSala(p.sala, p.salaNome || p.sala), fixo: false, membros: [] });
    m.get(p.sala).membros.push(p);
  }
  return [...m.values()];
}

// ------------------------------------------------------------ salas
async function entrarSala(id, nome, privada = false) {
  // clicar no canal em que você está mostra a chamada de novo (e reabre o meio, se o Esc escondeu)
  if (st.sala === id) { st.dm = null; st.verSala = null; st.meioFechado = false; render(); aplicarColunas(); return; }
  st.dm = null; st.verSala = null;
  if (!conectado()) { aviso(semConexao(), true); return; }
  if (!eu.nome) { abrirBoasVindas(); return; }
  const trocando = !!st.sala;
  if (st.sala) sairSala(true);
  st.sala = id; st.salaNome = nome; st.privada = privada; st.entrouEm = Date.now();
  // o servidor do canal, não o que está à vista (entrando pelo cartão de alguém ou movido, eles podem ser outros)
  { const s = servidorDoCanal(id); st.salaSrv = !privada && s !== 'geral' ? s : undefined; }
  // a tela da chamada privada fica no lugar do servidor: chamando do Início ou das Mensagens, ela vem para a frente
  if (privada) { st.modoMsgs = false; if (noInicio) mostrarInicio(false); }
  // o anúncio leva "há quanto tempo a chamada existe": em sala, refaz a cada 3 s (o Rust repete o último anúncio)
  clearInterval(st.relAnuncio); st.relAnuncio = setInterval(() => { if (st.sala) anunciar(); }, 3000);
  // a chamada já existia? pega o início de quem já está lá
  st.chInicio = Math.min(Date.now(), ...[...st.presenca.values()].filter((p) => p.sala === id && p.chInicio).map((p) => p.chInicio));
  registrar('info', `entrou na sala ${privada ? '(chamada privada)' : nome}`);
  render();
  await ligarMic();
  // o som vem depois de abrir o microfone: abrir o microfone mexe na saída de áudio do Windows e "engasgava" o som
  som(trocando ? 'trocar' : 'entrar'); // de uma sala para outra: uma variação do som de entrar
  if (st.sala !== id) { if (!st.sala && !$('dlg-config').open) pararMic(); return; } // saiu enquanto o microfone abria: não fica aberto à toa
  anunciar();
  reconciliar();
  render();
  if (!privada) setTimeout(() => { if (st.sala === id) pedirHistorico(id); }, 1200);
}

function sairSala(trocando = false) {
  if (!st.sala) return;
  registrar('info', 'saiu da sala');
  if ($('dlg-tela').open) $('dlg-tela').close('cancelar'); // a prévia da live não continua capturando a tela fora da sala
  // ainda chamando: a outra pessoa para de tocar (antes só o botão Cancelar avisava; saindo por outro caminho ela atendia uma sala vazia)
  if (st.chamando && !st.chamando.fim) enviarDireto(st.chamando.ip, st.chamando.porta, { tipo: 'convite-cancela' });
  st.saindo = true; // fechar as conexões abaixo não pode virar "fulano desligou" (era você que saiu)
  if (transmitindo() || st.nativo) pararTela();
  desligarCamera();
  st.ocultas.clear(); st.assistindo.clear(); st.assistindoIds.clear(); st.dispensadas.clear(); st.foco = null; // na próxima sala, cada live volta a pedir o Assistir
  for (const b of [...st.destacadas.keys()]) trazerDeVolta(b);
  for (const id of [...st.pares.keys()]) {
    enviar(st.pares.get(id), { tipo: 'tchau' });
    fecharPar(id);
  }
  st.saindo = false;
  // trocando de canal o microfone segue aberto (fechar e abrir piscava o ícone e cortava a voz)
  if (!$('dlg-config').open && !trocando) pararMic(); // nas configurações o teste de microfone continua
  fecharRegistroChamada();
  for (const a of document.querySelectorAll('.avatar.falando[data-fala]')) a.classList.remove('falando'); // saiu: a aura apaga em todo lugar
  st.sala = null; st.salaNome = ''; st.privada = false; st.salaSrv = undefined; st.chamando = null; st.chInicio = 0; st.chamadaCom = null;
  if (!trocando) st.querAssistir = null;
  sairTocador();
  clearInterval(st.relAnuncio); st.relAnuncio = null;
  anunciar();
  if (!trocando) render(); // trocando: a sala nova desenha logo em seguida (sem o "fora da chamada" no meio)
  if (!trocando) setTimeout(() => som('sair'), 120); // depois de fechar o microfone (mesmo motivo do som de entrar)
}

// Microfone: dispositivo -> volume -> "porta" (sensibilidade) -> o que vai para os amigos.
// O medidor lê o som antes do volume, para mostrar o que o microfone realmente capta.
async function abrirMicBruto() {
  const audio = { echoCancellation: !!eu.eco, noiseSuppression: !!eu.ruido, autoGainControl: false }; // ganho automático do Chromium mexe no volume do microfone no Windows (ia abaixando sozinho); o volume é o nosso
  if (eu.mic) {
    try { return await navigator.mediaDevices.getUserMedia({ audio: { ...audio, deviceId: { exact: eu.mic } }, video: false }); }
    catch (e) { if (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError') throw e; } // sumiu: usa o padrão
  }
  return navigator.mediaDevices.getUserMedia({ audio, video: false });
}

// duas chamadas ao mesmo tempo (sair e entrar de sala rápido) abriam dois microfones; a porta controlada não era a que ia para os outros
function ligarMic() {
  if (st.mic) return Promise.resolve();
  return (st.ligandoMic ||= ligarMicAgora().finally(() => { st.ligandoMic = null; }));
}
async function ligarMicAgora() {
  let bruto = null;
  try {
    bruto = await abrirMicBruto();
    st.audioCtx ||= new AudioContext();
    st.audioCtx.resume().catch(() => {});
    const ctx = st.audioCtx;
    const src = ctx.createMediaStreamSource(bruto);
    const an = ctx.createAnalyser(); an.fftSize = 1024;
    const ganho = ctx.createGain(); ganho.gain.value = eu.micVol / 100;
    const porta = ctx.createGain(); porta.gain.value = 0;
    const dest = ctx.createMediaStreamDestination();
    src.connect(an); src.connect(ganho); ganho.connect(porta); porta.connect(dest);
    st.micBruto = bruto;
    vigiarEntrada(bruto);
    st.micGraph = { src, an, ganho, porta, dest, buf: new Float32Array(an.fftSize), aberta: false, ate: 0, db: -100, eco: null };
    st.mic = dest.stream;
    st.silencioDesde = null;
    vigiarMic(true);
    aplicarMudo();
    medir('eu', st.mic);
    micNosPares();
  } catch (e) {
    st.mic = null;
    if (bruto && st.micBruto !== bruto) bruto.getTracks().forEach((t) => t.stop()); // abriu mas o resto falhou: não fica com o microfone do Windows preso
    aviso(e.name === 'NotAllowedError'
      ? 'Microfone bloqueado pelo Windows. Libere em Configurações › Privacidade › Microfone.'
      : 'Microfone indisponível. Entrando só para ouvir.', true);
  }
}

/** O microfone abriu com a conexão já criada (alguém chamou enquanto ele abria, ou você ligou depois de entrar só para ouvir):
 *  sem isso, a voz não chegava nessa pessoa até a conexão recomeçar. */
function micNosPares() {
  const t = st.mic?.getAudioTracks()[0];
  if (!t) return;
  for (const par of st.pares.values()) {
    if (!par.pc || par.pc.connectionState === 'closed' || par.micSender?.track === t) continue;
    try {
      if (par.micSender) par.micSender.replaceTrack(t).catch(() => {});
      else par.micSender = par.pc.addTrack(t, st.mic);
    } catch (e) { registrar('aviso', 'microfone na conexão: ' + e); }
  }
}

function pararMic() {
  // ainda abrindo (fechou o teste de microfone logo depois de abrir): fecha quando terminar de abrir, se ninguém precisar dele
  if (!st.micGraph) { st.ligandoMic?.then(() => { if (!st.sala && !$('dlg-config').open && $('boas-vindas')?.classList.contains('oculto') !== false) pararMic(); }); return; }
  try { st.micGraph.src.disconnect(); st.micGraph.porta.disconnect(); } catch {}
  st.micBruto?.getTracks().forEach((t) => t.stop());
  st.mic?.getTracks().forEach((t) => t.stop());
  st.mic = null; st.micBruto = null; st.micGraph = null; st.silencioDesde = null;
  vigiarMic(false);
  pararMedidor('eu');
  mostrarFaixas();
}

/** A cada 20 ms: nível do microfone, abre/fecha a "porta" e percebe microfone que só capta silêncio. */
function cuidarMic() {
  const g = st.micGraph;
  if (!g) return;
  // o áudio do app parou (troca de fone, Windows suspendeu): nada sai para os outros até voltar
  if (st.audioCtx.state !== 'running' && !g.retomando) {
    g.retomando = true;
    registrar('aviso', 'microfone: áudio do app ' + st.audioCtx.state + ', retomando');
    st.audioCtx.resume().catch(() => {}).finally(() => { g.retomando = false; });
  }
  g.an.getFloatTimeDomainData(g.buf);
  let s = 0;
  for (const x of g.buf) s += x * x;
  const rms = Math.sqrt(s / g.buf.length);
  g.db = rms > 0 ? Math.max(-100, 20 * Math.log10(rms)) : -100;
  const agora = performance.now();
  // segura aberta um pouquinho depois da fala (ou depois de soltar a tecla)
  if (usandoTecla() ? st.ptt : g.db > eu.sens) g.ate = agora + (usandoTecla() ? 150 : 250);
  const abrir = agora < g.ate;
  if (abrir !== g.aberta) {
    g.aberta = abrir;
    g.porta.gain.setTargetAtTime(abrir ? 1 : 0, st.audioCtx.currentTime, abrir ? 0.01 : 0.06);
  }
  // silêncio "digital" (abaixo de -90 dB) por muito tempo = microfone mudo no aparelho, volume do
  // Windows no zero, Windows bloqueando ou dispositivo errado. Microfone de verdade em sala quieta fica em -60/-70 dB.
  if (g.db <= -90 && !st.mudo) { st.silencioDesde ??= agora; }
  else st.silencioDesde = null;
  const semSom = st.silencioDesde != null && agora - st.silencioDesde > 6000;
  if (semSom !== st.avisoMic) {
    st.avisoMic = semSom;
    if (semSom) registrar('aviso', 'microfone sem som (silêncio total por 6 s)');
    renderEu();
    for (const par of st.pares.values()) enviarEstado(par);
  }
}
/** O Windows derrubou o microfone (dispositivo trocado, desconectado, outro app tomou): abre de novo só a entrada,
 *  sem mexer no que vai para os outros (o fluxo de saída é o mesmo). Silêncio não conta: há microfone que manda zero quando quieto. */
function vigiarEntrada(bruto) {
  for (const tr of bruto.getAudioTracks()) tr.onended = () => { if (st.micBruto === bruto) { registrar('aviso', 'microfone: o Windows fechou o dispositivo'); reabrirMic(); } };
}
async function reabrirMic() {
  const g = st.micGraph;
  if (!g || Date.now() - (st.reabriuMic || 0) < 3000) return;
  st.reabriuMic = Date.now();
  st.audioCtx?.resume().catch(() => {});
  try {
    const bruto = await abrirMicBruto();
    if (st.micGraph !== g) { bruto.getTracks().forEach((t) => t.stop()); return; }
    const src = st.audioCtx.createMediaStreamSource(bruto);
    src.connect(g.an); src.connect(g.ganho);
    try { g.src.disconnect(); } catch {}
    st.micBruto?.getTracks().forEach((t) => t.stop());
    g.src = src; st.micBruto = bruto; vigiarEntrada(bruto);
    registrar('info', 'microfone reaberto');
  } catch (e) { registrar('aviso', 'microfone: não consegui reabrir (' + e.name + ')'); }
}
// só roda com o microfone aberto (sala ou teste do microfone): parado, o app não acorda 50 vezes por segundo
let relogioMic = null;
function vigiarMic(ligar) {
  if (ligar && !relogioMic) relogioMic = setInterval(cuidarMic, 20);
  if (!ligar && relogioMic) { clearInterval(relogioMic); relogioMic = null; }
  if (typeof sincronizarTeclas === 'function') sincronizarTeclas(); // microfone aberto ou fechado: a tecla de falar passa a ser vigiada ou não
}

/** "Parar de ouvir": silencia todo mundo (voz e transmissões) e também o seu microfone. */
function alternarSurdo() {
  st.surdo = !st.surdo;
  if (st.surdo) { st.mudoAntes = st.mudo; st.mudo = true; }
  else st.mudo = st.mudoAntes ?? false;
  aplicarSilencios();
  if (ctxSomTela) (st.surdo || !tocadoresAtivos ? ctxSomTela.suspend() : ctxSomTela.resume()).catch(() => {}); // sem live tocando, fica parado
  T.event.emit('surdo', st.surdo).catch(() => {}); // janelas destacadas da live
  som(st.surdo ? 'mudo' : 'ligado');
  aplicarMudo();
}

/** "Silenciar áudio" (todo mundo) e "Silenciar só para mim" (uma pessoa). */
function aplicarSilencios() {
  for (const a of $('audios').children) aplicarVolumePar(a);
  for (const box of st.midia.values()) {
    if (box._video && box._par) box._video.muted = st.surdo || st.silenciados.has(box._par.id);
    if (box._visor && box._par) box._visor.definirVolume(volumeVisor(box._par.id)); // live pela placa de vídeo também
  }
}
/** Volume do som de uma live nativa: o da barrinha, ou zero para quem eu silenciei. */
const volumeVisor = (id) => (st.silenciados.has(id) ? 0 : (st.volumesTela[id] ?? 100) / 100);

function aplicarMudo() {
  if (st.mic) st.mic.getAudioTracks().forEach((t) => (t.enabled = !st.mudo));
  for (const par of st.pares.values()) enviarEstado(par);
  anunciar();
  render();
  sincronizarBandeja();
}

// ------------------------------------------------------------ sinalização
/** Porta onde recebo a combinação: a do Radmin (TCP) ou a do IPv6 (UDP), conforme o caminho do outro. */
const minhaPorta = (ip) => (ip?.includes(':') ? st.rede.porta6 : caminhoDe(ip) === 'internet' ? st.rede.porta4 : st.rede.porta);
function enviar(par, corpo) {
  const msg = JSON.stringify({ ...corpo, de: eu.id, nome: eu.nome, sala: st.sala, porta: minhaPorta(par.ip), g: par.g });
  par.envio = par.envio
    .then(() => cifrarPara(par.id, msg))
    .then((m) => invoke('enviar_sinal', { ip: par.ip, porta: par.porta, msg: m }))
    .catch((e) => console.warn('enviar_sinal', e));
}

function enviarDireto(ip, porta, corpo) {
  const msg = JSON.stringify({ ...corpo, de: eu.id, nome: eu.nome, porta: minhaPorta(ip) });
  const id = [...st.presenca.values()].find((p) => p.ip === ip && p.porta === porta)?.id; // mesmo IP pode ter mais de um app (cópias no mesmo PC)
  return cifrarPara(id, msg).then((m) => invoke('enviar_sinal', { ip, porta, msg: m })).catch((e) => console.warn(e));
}
/** Abre o envelope cifrado (se for um) e entrega. A porta de fora vale (IPv6/IP público: a de onde veio). */
async function receberSinal(ev) {
  let m;
  try { m = JSON.parse(ev.msg); } catch { return; }
  if (!m || typeof m.x !== 'string') {
    if (typeof m?.de === 'string' && chaveMudou(m.de)) return; // chave diferente da fixada: só depois de Confiar no cartão
    return aoReceberSinal(ev);
  }
  if (typeof m.de !== 'string' || m.de.length > 64 || ID_PROIBIDO.has(m.de) || st.presenca.get(m.de)?.ip !== ev.ip) return;
  // um por vez de cada pessoa, na ordem em que chegaram: abrir é assíncrono, e um ICE pequeno passava na frente do SDP grande
  const fila = (filaRx.get(m.de) || Promise.resolve()).then(async () => {
    const claro = await decifrarDe(m.de, m.x);
    let dentro;
    try { dentro = claro && JSON.parse(claro); } catch { return; }
    if (!dentro || dentro.de !== m.de) return; // o de dentro tem que ser o mesmo do envelope
    aoReceberSinal({ ...ev, msg: claro });
  }).catch(() => {});
  filaRx.set(m.de, fila);
  fila.then(() => { if (filaRx.get(m.de) === fila) filaRx.delete(m.de); });
}
const filaRx = new Map();

// Limite por pessoa e por tipo (quantas vezes, em quantos segundos): um app modificado não consegue inundar este
// com ligações, reações, edições, pedidos de histórico ou de foto. O que passar disso é ignorado (e registrado uma vez).
const LIMITES = { convite: [2, 10], 'pedir-foto': [3, 30], 'pedir-banner': [6, 30], foto: [4, 30], banner: [6, 30], 'pedir-foto-grupo': [3, 30], 'pedir-previa': [4, 30], 'pedir-capa': [6, 30], 'pedir-icones': [4, 60], amizade: [6, 30], 'amigos-comum': [6, 30], 'amigos-comum-r': [6, 30], 'hist-pedir': [4, 10], 'msg-reagir': [30, 10],
  'msg-mudar': [20, 10], 'msg-fixar': [10, 10], 'chave-gif': [2, 60], msg: [40, 10], digitando: [12, 5], mover: [6, 10], tirar: [6, 10],
  'pacote-pedir': [6, 30], pacote: [8, 30], 'som-tocar': [5, 10], previa: [6, 30], capa: [8, 30], icones: [6, 60], 'foto-grupo': [6, 30], sdp: [30, 10],
  hist: [10, 10], 'msg-ok': [80, 10], 'msg-visto': [80, 10], grupo: [10, 10] };
const contagens = new Map();
function passouDoLimite(de, tipo) {
  const lim = LIMITES[tipo];
  if (!lim) return false;
  if (contagens.size > 2000) contagens.clear();
  const k = de + '|' + tipo, agora = Date.now();
  let c = contagens.get(k);
  if (!c || agora - c.ini > lim[1] * 1000) contagens.set(k, (c = { ini: agora, n: 0, avisou: false }));
  if (++c.n <= lim[0]) return false;
  if (!c.avisou) { c.avisou = true; registrar('aviso', `muitos "${tipo}" de ${de.slice(0, 8)}: ignorados por ${lim[1]} s`); }
  return true;
}

function aoReceberSinal({ ip, msg }) {
  let m;
  try { m = JSON.parse(msg); } catch { return; }
  if (!m || typeof m.de !== 'string' || m.de.length > 64 || m.de === eu.id || ID_PROIBIDO.has(m.de) || typeof m.tipo !== 'string') return;
  const pres = st.presenca.get(m.de);
  // só de quem está online e do IP que essa pessoa anuncia: sem isso, dava para usar o id de quem está offline
  // (editar e apagar as mensagens dela, por exemplo)
  if (!pres || pres.ip !== ip) return;
  if (ip.includes(':') || caminhoDe(ip) === 'internet') m.porta = pres.porta; // IPv6 / IP público: a resposta volta para a porta de onde a pessoa fala
  if (passouDoLimite(m.de, m.tipo)) return;

  if (m.tipo === 'pedir-foto') {
    if (eu.foto) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'foto', fotoId: eu.fotoId, foto: eu.foto });
    return;
  }
  if (m.tipo === 'foto') return receberFoto(m);
  if (m.tipo === 'pedir-banner') {
    if (m.placa === 1) { if (eu.placa && bannerValido(eu.placaImg)) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'banner', bannerId: eu.placaImgId, banner: eu.placaImg, placa: 1 }); }
    else if (bannerValido(eu.banner)) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'banner', bannerId: eu.bannerId, banner: eu.banner });
    return;
  }
  if (m.tipo === 'banner') return receberBanner(m);
  if (m.tipo === 'pedir-foto-grupo') {
    if (eu.grupoFoto && m.fotoId === eu.grupo.fotoId && st.grupoFotoTem === eu.grupo.fotoId) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'foto-grupo', fotoId: eu.grupo.fotoId, foto: eu.grupoFoto });
    else { const e = eu.servidores.find((x) => x.foto && x.fotoTem === m.fotoId && x.fotoId === m.fotoId && pres?.srvs.includes(x.id)); if (e) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'foto-grupo', fotoId: e.fotoId, foto: e.foto }); }
    return;
  }
  if (m.tipo === 'foto-grupo') { receberFotoGrupo(m); return; }
  if (m.tipo === 'pedir-previa') {
    // só para quem está no mesmo servidor da sala da live
    if (st.minhaPrevia && transmitindo() && !st.privada && pres && (!st.salaSrv || st.salaSrv === 'geral' || pres.srvs.includes(st.salaSrv))) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'previa', id: st.minhaPrevia.id, img: st.minhaPrevia.img });
    return;
  }
  if (m.tipo === 'previa') { if (pres) receberPrevia(m); return; }
  if (m.tipo === 'pedir-capa') { const c = eu.mostrarAtv !== false && st.atv.mus?.capa; if (c && pres) enviarDireto(ip, Number(m.porta) | 0, { tipo: 'capa', id: c.id, img: c.img }); return; }
  if (m.tipo === 'capa') { if (pres) receberCapa(m); return; }
  if (m.tipo === 'pedir-icones') { if (pres) enviarIcones(ip, Number(m.porta) | 0, m.n); return; }
  if (m.tipo === 'icones') { if (pres) receberIcones(m); return; }
  if (m.tipo === 'pacote-pedir') { enviarPacote(ip, Number(m.porta) | 0, pres, m.srv); return; }
  if (m.tipo === 'pacote') { receberPacote(m, pres); return; }
  if (m.tipo === 'som-tocar') { receberSomPk(m, pres); return; }
  if (m.tipo === 'amizade') { receberAmizade(m); return; }
  if (m.tipo === 'amigos-comum' || m.tipo === 'amigos-comum-r') { receberAmigosEmComum(m, ip); return; }
  if (tratarSinalConversa(m, ip)) return;
  if (m.tipo === 'mover' || m.tipo === 'tirar') { if (pres) receberMover(m); return; }
  if (m.tipo === 'convite') return receberConvite(m, ip);
  if (m.tipo === 'convite-resp') return receberRespostaConvite(m);
  if (m.tipo === 'convite-cancela') {
    if (st.convite && st.convite.de === m.de) { $('dlg-convite').close('nao-silencioso'); }
    return;
  }

  if (!st.sala || m.sala !== st.sala) return;
  if (!st.privada && banidoNoServidor(m.de, st.salaSrv || 'geral')) return; // banido não entra mais nas salas do servidor
  let par = st.pares.get(m.de);
  if (par && m.g && par.gRemota && m.g !== par.gRemota) {
    // a outra pessoa recriou a conexão (reconectou): recria a nossa também
    fecharPar(m.de);
    par = null;
  }
  // chamada privada: só entra quem foi chamado ou já está nela (antes, qualquer um com o id da sala ouvia a chamada)
  // (o id da sala vai no anúncio de presença: anunciar o mesmo id não basta para entrar)
  if (!par && st.privada && m.de !== (st.chamadaReg?.pessoa ?? st.chamadaCom)) return;
  if (!par) {
    if (m.tipo === 'tchau') { if ((st.chamadaReg?.pessoa ?? st.chamadaCom) === m.de) outroDesligou(pres?.nome || texto(m.nome, 32) || 'A outra pessoa'); return; }
    par = criarPar({ id: m.de, ip, porta: Number(m.porta) | 0, nome: pres?.nome || texto(m.nome, 32), cor: pres?.cor });
  }
  if (m.g) par.gRemota = m.g;
  par.fila = par.fila.then(() => tratarSinal(par, m)).catch((e) => console.warn('sinal', e));
}

async function tratarSinal(par, m) {
  const pc = par.pc;
  if (pc.signalingState === 'closed') return;
  if (m.tipo === 'tchau') {
    st.bloqueio.set(par.id, Date.now() + 4000);
    fecharPar(par.id, true);
    return;
  }
  if (m.tipo === 'sdp') {
    const d = m.sdp;
    if (!d || (d.type !== 'offer' && d.type !== 'answer') || typeof d.sdp !== 'string') return;
    // "negociação perfeita": se os dois oferecem ao mesmo tempo, o educado cede
    const colisao = d.type === 'offer' && (par.fazendoOferta || pc.signalingState !== 'stable');
    par.ignorar = !par.educado && colisao;
    if (par.ignorar) return;
    await pc.setRemoteDescription({ type: d.type, sdp: ajustarBitrateSdp(d.sdp, par) });
    par.presetSdp = alvo().chave;
    if (d.type === 'offer') {
      await pc.setLocalDescription();
      enviar(par, { tipo: 'sdp', sdp: sdpPermitido(pc.localDescription) });
    }
  } else if (m.tipo === 'ice') {
    const c = caminhoPermitido(m.candidate);
    if (c) try { await pc.addIceCandidate(c); } catch (e) { if (!par.ignorar) console.warn(e); }
  }
}

// ------------------------------------------------------------ rede sem o Radmin (Só IPv6)
/** Tem por onde falar com o grupo: Radmin, ou IPv6 com Só IPv6 marcado. */
const conectado = () => !!(st.rede.ip || (eu.conexao === 'ipv6' && st.rede.ip6) || (eu.conexao === 'meuip' && st.rede.ip4));
/** STUN no WebRTC: na Automática e no IP público (é ele que acha o caminho pela internet). */
const iceServidores = () => (['auto', 'meuip'].includes(eu.conexao || 'auto') ? [{ urls: 'stun:stun.l.google.com:19302' }] : []);
/** IP público: abre o socket e descobre o IP:porta (o Rust só faz uma vez). */
function abrirIpPublico() { if (eu.conexao !== 'meuip') return invoke('fechar_ip_publico').catch(() => {}); invoke('abrir_ip_publico').then((r) => { st.rede = r; definirAmigos(); anunciar(); render(); }).catch(() => aviso('Sem IP público.', true)); }
const semConexao = () => (eu.conexao === 'ipv6' ? 'Sem IPv6 da internet.' : eu.conexao === 'meuip' ? 'Sem IP público.' : eu.redeVirtual === 'tailscale' ? 'Tailscale não está conectado.' : 'Radmin VPN não está conectado.');

/** Código de conexão: o meu IPv6 e a porta, em 24 letras ("RVC-..."). */
function ipv6Bytes(ip) {
  const [a, b] = ip.split('::');
  const pa = a ? a.split(':') : [], pb = b ? b.split(':') : [];
  const g = [...pa, ...(b === undefined ? [] : Array(8 - pa.length - pb.length).fill('0')), ...pb];
  if (g.length !== 8 || g.some((h) => !/^[0-9a-f]{1,4}$/i.test(h))) return null;
  return g.flatMap((h) => { const n = parseInt(h, 16); return [n >> 8, n & 255]; });
}
function meuCodigo() {
  // IP público: 4 bytes do IP + 2 da porta = 8 letras
  if (eu.conexao === 'meuip') return st.rede.ip4 && st.rede.porta4 ? 'RVC-' + btoa(String.fromCharCode(...st.rede.ip4.split('.').map(Number), st.rede.porta4 >> 8, st.rede.porta4 & 255)).replace(/\+/g, '-').replace(/\//g, '_') : '';
  const b = st.rede.ip6 && st.rede.porta6 && ipv6Bytes(st.rede.ip6);
  if (!b) return '';
  return 'RVC-' + btoa(String.fromCharCode(...b, st.rede.porta6 >> 8, st.rede.porta6 & 255)).replace(/\+/g, '-').replace(/\//g, '_');
}
/** "RVC-..." para "[ip]:porta" (null se não for um código válido). */
function lerCodigo(c) {
  if (/^RVC-[A-Za-z0-9_-]{8}$/.test(c)) {
    const b = [...atob(c.slice(4).replace(/-/g, '+').replace(/_/g, '/'))].map((x) => x.charCodeAt(0));
    const v = ipv4Valido(`${b.slice(0, 4).join('.')}:${(b[4] << 8) | b[5]}`);
    return v ? `${v.ip}:${v.porta}` : null;
  }
  if (!/^RVC-[A-Za-z0-9_-]{24}$/.test(c)) return null;
  const b = [...atob(c.slice(4).replace(/-/g, '+').replace(/_/g, '/'))].map((x) => x.charCodeAt(0));
  const g = []; for (let i = 0; i < 16; i += 2) g.push(((b[i] << 8) | b[i + 1]).toString(16));
  const ip = g.join(':'), porta = (b[16] << 8) | b[17];
  return caminhoDe(ip) === 'IPv6' && porta ? `[${ip}]:${porta}` : null;
}
/** O endereço de quem já falou comigo pelo IPv6 fica guardado: se o IPv6 dele mudar, ele mesmo avisa o novo. */
st.vistos6 = {};
function aprenderEndereco(id, ip, porta, teste) {
  const end = ip.includes(':') ? `[${ip}]:${porta}` : `${ip}:${porta}`;
  if (!porta || (teste ? st.vistos6[id] : eu.vistos6?.[id]) === end) return;
  if (teste) st.vistos6[id] = end;
  else { eu.vistos6 = Object.fromEntries([...Object.entries(eu.vistos6 || {}).filter(([k]) => k !== id).slice(-31), [id, end]]); salvarEmBreve(); }
  definirAmigos();
}
/** Sem VPN, cada um precisava do código de todos. Agora cada anúncio leva o endereço de quem ele já alcança, e quem
 *  recebe passa a chamar essas pessoas também: com o código de uma só, o resto do grupo aparece sozinho. */
function vizinhosParaAnunciar() {
  if (eu.conexao === 'radmin' || souCopiaTeste()) return undefined;
  const l = Object.entries(eu.vistos6 || {}).filter(([id]) => { const p = st.presenca.get(id); return p && !p.teste && Date.now() - p.visto < 15000; }).map(([, e]) => e).slice(0, 12);
  return l.length ? l : undefined;
}
st.indicados = new Map(); // "[ip]:porta" -> quando foi indicado
const enderecoValido = (e) => {
  if (typeof e !== 'string' || e.length > 60) return null;
  const m = /^\[([0-9a-f:]+)\]:(\d{1,5})$/i.exec(e);
  if (m) return ipv6Valido(m[1]) && +m[2] > 0 && +m[2] < 65536 ? e : null;
  const v = ipv4Valido(e);
  return v ? `${v.ip}:${v.porta}` : null;
};
function aprenderVizinhos(l) {
  let novo = false;
  const meus = new Set([meuEndereco6(), meuEndereco4()]);
  for (const x of l.slice(0, 12)) {
    const e = enderecoValido(x);
    if (!e || meus.has(e)) continue;
    if (!st.indicados.has(e)) novo = true;
    st.indicados.set(e, Date.now());
  }
  for (const [e, t] of st.indicados) if (Date.now() - t > 10 * 60000) { st.indicados.delete(e); novo = true; }
  while (st.indicados.size > 32) st.indicados.delete(st.indicados.keys().next().value);
  if (novo) definirAmigos();
}
const meuEndereco6 = () => (st.rede.ip6 && st.rede.porta6 ? `[${st.rede.ip6}]:${st.rede.porta6}` : '');
const meuEndereco4 = () => (st.rede.ip4 && st.rede.porta4 ? `${st.rede.ip4}:${st.rede.porta4}` : '');
function definirAmigos() {
  const ips = [...eu.amigos, ...(eu.codigos || []).map(lerCodigo).filter(Boolean), ...Object.values(eu.vistos6 || {}), ...Object.values(st.vistos6), ...st.indicados.keys()];
  return invoke('definir_amigos', { ips: [...new Set(ips)] }).catch(() => {});
}

// ------------------------------------------------------------ live por IPv6
/** Endereço IPv6 da internet (texto vindo de outro PC: só hexa e dois-pontos, curto). */
const ipv6Valido = (x) => (typeof x === 'string' && x.length <= 39 && /^[0-9a-f:]+$/i.test(x) && x.includes(':') && caminhoDe(x) === 'IPv6' ? x : null);
/** "ip:porta" da internet (IPv4 direto de quem transmite) para { ip, porta }. */
function ipv4Valido(x) {
  const m = typeof x === 'string' && /^(\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})$/.exec(x);
  const porta = m ? Number(m[2]) : 0;
  return m && caminhoDe(m[1]) === 'internet' && m[1].split('.').every((o) => o <= 255) && porta > 0 && porta < 65536 && !/^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.|127\.|169\.254\.|2[2-5]\d\.)/.test(m[1]) ? { ip: m[1], porta } : null;
}
/** Pedidos de "abrir caminho" de quem vai assistir: { código da live: { ip, porta } }. */
function furosValidos(f) {
  if (!f || typeof f !== 'object') return null;
  const ok = {};
  for (const [k, v] of Object.entries(f).slice(0, 8)) {
    const porta = Number(v?.porta) | 0;
    if (/^[0-9a-f]{32}$/.test(k) && (ipv6Valido(v?.ip) || ipv4Valido(`${v?.ip}:${porta}`)) && porta > 0 && porta < 65536) ok[k] = { ip: v.ip, porta };
  }
  return ok;
}
/** Quem transmite: alguém pediu para abrir caminho para a minha live (Só IPv6). */
function atenderFuros(par) {
  const f = st.nativo?.compartilhando && par.remoto.furos?.[st.nativo.chave];
  if (!f) return;
  // no máximo a cada 5 s para o mesmo endereço (1 s se mudou): cada "estado" recebido disparava pacotes para o endereço que o outro escolhesse
  const alvo = f.ip + ':' + f.porta, agora = Date.now();
  if (agora - (par._furoEm || 0) < (par._furo === alvo ? 5000 : 1000)) return;
  par._furo = alvo; par._furoEm = agora;
  (st.viaDireta ||= new Map()).set(f.ip, par.id);
  invoke('furar_live', { ip: f.ip, porta: f.porta }).catch(() => {});
}

// ------------------------------------------------------------ caminhos da voz
// Configurações > Conexão: Automática (o WebRTC escolhe entre todos), Só Radmin, ou Só IPv6 (IPv6 da internet, sem o
// Radmin: para testar a ligação direta; se não passar, a voz não conecta). Vale para o que eu ofereço e para o que
// aceito, então o mais restrito dos dois lados manda. A combinação (sinalização) ainda vai pelo Radmin.
function caminhoPermitido(c) {
  const modo = eu.conexao || 'auto', p = (c?.candidate || '').split(' ');
  if (p.length < 8) return c; // fim dos candidatos ("") passa sempre
  const tipo = caminhoDe(p[4]);
  // Automática: o Radmin fica por último (o túnel TCP dele trava a voz e a live); o direto ganha quando funciona
  if (modo === 'auto') {
    if (tipo !== 'Radmin') return c;
    p[3] = String(Math.min(Number(p[3]) || 0, 1000));
    return { ...c, candidate: p.join(' ') };
  }
  // 'radmin' = só pela VPN escolhida (Radmin ou Tailscale)
  return (modo === 'radmin' && tipo === (eu.redeVirtual === 'tailscale' ? 'Tailscale' : 'Radmin')) || (modo === 'ipv6' && tipo === 'IPv6') || (modo === 'meuip' && tipo === 'internet') ? c : null;
}
function sdpPermitido(d) {
  if (!d) return d;
  const fim = String.fromCharCode(13, 10);
  const sdp = d.sdp.split(fim).map((l) => {
    if (!l.startsWith('a=candidate:')) return l;
    const c = caminhoPermitido({ candidate: l.slice(2) });
    return c ? 'a=' + c.candidate : null;
  }).filter((l) => l !== null).join(fim);
  return { type: d.type, sdp };
}

// ------------------------------------------------------------ conexões WebRTC
function criarPar(info) {
  // Automática: o STUN público só diz o IP da internet deste PC (para a ligação direta); nada da conversa passa por ele
  const pc = new RTCPeerConnection({ iceServers: iceServidores(), bundlePolicy: 'max-bundle' });
  const par = {
    id: info.id, ip: info.ip, porta: info.porta, nome: info.nome, cor: info.cor,
    pc, g: crypto.randomUUID().slice(0, 8), gRemota: null,
    educado: eu.id > info.id, fazendoOferta: false, ignorar: false,
    envio: Promise.resolve(), fila: Promise.resolve(),
    streams: new Map(), criado: Date.now(), remoto: {}, stats: null, ultimo: null,
    sTelaV: null, sTelaA: null, codecUsado: null,
  };
  st.pares.set(info.id, par);

  par.dc = pc.createDataChannel('estado', { negotiated: true, id: 0 });
  par.dc.onopen = () => enviarEstado(par);
  // Passar o controle: teclado e mouse de quem assiste (controle.js)
  par.dcIn = pc.createDataChannel('entrada', { negotiated: true, id: 1 });
  par.dcIn.onmessage = (e) => receberEntrada(par, e.data);
  par.dcIn.onclose = () => { if (jogadorDe(par.id)) invoke('soltar_controle').catch(() => {}); }; // quem jogava caiu: nada fica apertado
  par.dc.onmessage = (e) => {
    try {
      const d = JSON.parse(e.data);
      if (d.risco) receberRisco(par, d.risco); // lápis na live (desenho.js)
      // só o risco, sem o estado: antes caía no estado abaixo e apagava tudo da pessoa (live, câmera, mudo). Quem
      // transmitia e desenhava na própria live sumia para todos, e o AO VIVO não abria mais nada.
      if (!('mudo' in d)) return;
      // pediu o meu estado (abriu o AO VIVO e a live dessa pessoa não tinha chegado aqui): manda de novo
      if (d.quer === 1 && Date.now() - (par.respondeuEm || 0) > 2000) { par.respondeuEm = Date.now(); setTimeout(() => enviarEstado(par), 0); }
      if (d.toc) receberTocador(d.toc); // tocador da sala (YouTube / SoundCloud)
      // passar o controle (controle.js): o que posso usar e meu número de jogador
      const ctrl = d.ctrl && typeof d.ctrl === 'object' && (d.ctrl.tm === true || d.ctrl.pad === true) ? { tm: d.ctrl.tm === true, pad: d.ctrl.pad === true, n: Math.max(2, Math.min(8, Number(d.ctrl.n) | 0)) } : null;
      if (ctrl && !par.remoto.ctrl) aviso(`${par.nome} passou o controle para você.`, 'ok');
      if (d.transmitindo && !par.remoto.transmitindo) som('live');
      else if (!d.transmitindo && par.remoto.transmitindo) som('liveFim');
      par.remoto = { ctrl, mudo: !!d.mudo, surdo: !!d.surdo, micSemSom: !!d.micSemSom, transmitindo: !!d.transmitindo, nativa: Number(d.nativa) || null, chave: /^[0-9a-f]{32}$/.test(d.chave || '') ? d.chave : null, soAudio: texto(d.soAudio, 60) || null, soAudioIc: icValido(d.soAudioIc) ? d.soAudioIc : null, udp: d.udp === 1, cam: texto(d.cam, 64) || null,
        conexao: ['auto', 'radmin', 'ipv6', 'meuip'].includes(d.conexao) ? d.conexao : 'auto', nativa6: ipv6Valido(d.nativa6), nativa4: ipv4Valido(d.nativa4), furos: furosValidos(d.furos),
        rep: d.rep === 1, aac: d.aac === 1, hevc: d.hevc === 1, plano: planoValido(d.plano), repasse: d.repasse && /^[0-9a-f]{32}$/.test(d.repasse.chave || '') && (Number(d.repasse.porta) | 0) > 0 ? { porta: Number(d.repasse.porta) | 0, chave: d.repasse.chave } : null };
      atenderFuros(par);
      atualizarMidia();
      render();
    } catch {}
  };

  pc.onnegotiationneeded = () => negociar(par);
  pc.onicecandidate = ({ candidate }) => { const c = candidate && caminhoPermitido(candidate.toJSON()); if (c) enviar(par, { tipo: 'ice', candidate: c }); };
  pc.ontrack = (ev) => {
    const s = ev.streams[0] || new MediaStream([ev.track]);
    par.streams.set(s.id, s);
    s.onaddtrack = () => atualizarMidia();
    s.onremovetrack = () => { if (!s.getTracks().length) par.streams.delete(s.id); atualizarMidia(); };
    atualizarMidia();
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') pc.restartIce();
    if (['connected', 'failed', 'disconnected'].includes(pc.connectionState)) registrar(pc.connectionState === 'connected' ? 'info' : 'aviso', `conexão com ${par.nome}: ${pc.connectionState}`);
    if (pc.connectionState === 'connected' && st.privada && (!st.chamadaCom || st.chamadaCom === par.id)) iniciarRegistroChamada(par.id);
    render();
  };

  if (st.mic) for (const t of st.mic.getAudioTracks()) par.micSender = pc.addTrack(t, st.mic);
  if (st.tela) adicionarTela(par);
  if (st.cam) adicionarCam(par);
  return par;
}

async function negociar(par) {
  try {
    par.fazendoOferta = true;
    await par.pc.setLocalDescription();
    enviar(par, { tipo: 'sdp', sdp: sdpPermitido(par.pc.localDescription) });
  } catch (e) {
    console.warn('negociar', e);
  } finally {
    par.fazendoOferta = false;
  }
}

/** Chamada privada: a outra pessoa desligou, a chamada acaba aqui também. */
function outroDesligou(nome) {
  // chamadaCom vale também quando a conexão nunca chegou a fechar (antes, só depois de conectar)
  if (!st.privada || !(st.chamadaReg || st.chamadaCom) || st.pares.size || st.saindo) return;
  aviso(nome + ' desligou.');
  sairSala();
}
function fecharPar(id, saiu = false) {
  const par = st.pares.get(id);
  if (!par) return;
  try { par.pc.close(); } catch {}
  st.pares.delete(id);
  pararMedidor('par:' + id);
  atualizarMidia();
  render();
  // chamada privada: disse tchau, ou o anúncio já mostra que saiu: acaba na hora. Senão (pode ser só reconexão),
  // confere de novo a cada meio segundo por 5 s.
  if (st.privada && (st.chamadaReg || st.chamadaCom === id)) {
    const sala = st.sala;
    let n = 0;
    const conferir = () => {
      if (st.sala !== sala || st.pares.size) return;
      if (saiu || st.presenca.get(id)?.sala !== sala) return outroDesligou(par.nome);
      if (++n < 10) setTimeout(conferir, 500);
    };
    conferir();
  }
}

function enviarEstado(par, quer = false) {
  if (par.dc && par.dc.readyState === 'open') {
    par.dc.send(JSON.stringify({ quer: quer ? 1 : undefined, toc: st.toc || undefined, ctrl: ctrlPara(par.id), mudo: st.mudo, surdo: st.surdo, micSemSom: !!st.avisoMic, transmitindo: transmitindo(), nativa: st.nativo?.compartilhando ? st.nativo.porta : null, chave: st.nativo?.compartilhando ? st.nativo.chave : null, udp: st.nativo?.compartilhando ? 1 : undefined, cam: st.cam ? st.camMsid.id : null,
      conexao: eu.conexao || 'auto', nativa6: st.nativo?.compartilhando && st.nativo.ip6 ? st.nativo.ip6 : undefined, nativa4: st.nativo?.compartilhando && st.nativo.ip4 ? st.nativo.ip4 : undefined, furos: st.furos?.size ? Object.fromEntries(st.furos) : undefined,
      rep: st.rede?.ip && !(st.repasseFalhou > Date.now()) ? 1 : undefined, aac: 1, hevc: suportaHevc ? 1 : undefined, soAudio: st.nativo?.compartilhando && st.soAudio ? (st.fonteSel?.nomeAudio || 'Som do PC').slice(0, 60) : undefined, soAudioIc: st.nativo?.compartilhando && st.soAudio ? st.fonteSel?.iconeAudio || undefined : undefined, plano: st.nativo?.compartilhando && st.planoRep ? st.planoRep : undefined, repasse: st.meuRepasse?.porta ? { porta: st.meuRepasse.porta, chave: st.meuRepasse.chave } : undefined }));
  }
}

function reconciliar() {
  if (!st.sala) return;
  const agora = Date.now();
  for (const p of st.presenca.values()) {
    if (p.sala !== st.sala || st.pares.has(p.id) || !p.porta) continue;
    if (st.privada && p.id !== (st.chamadaReg?.pessoa ?? st.chamadaCom)) continue; // chamada privada: só com quem foi chamado
    if ((st.bloqueio.get(p.id) || 0) > agora) continue;
    if (!st.privada && banidoNoServidor(p.id, st.salaSrv || 'geral')) continue; // banido: não reabre a conexão a cada segundo
    criarPar(p);
  }
  for (const [id, par] of st.pares) {
    const p = st.presenca.get(id);
    if (p) { par.ip = p.ip; par.porta = p.porta || par.porta; par.nome = p.nome; par.cor = p.cor; }
    const fora = !p || p.sala !== st.sala;
    const idade = agora - par.criado;
    if (par.pc.connectionState === 'connected') par.okEm = agora;
    if (fora && idade > 8000) fecharPar(id);
    // não conectou em 20 s (ou caiu há 20 s): tenta de novo do zero. Contava desde a criação, então
    // uma queda curta numa conexão antiga derrubava tudo na hora, sem dar tempo ao restartIce
    else if (par.pc.connectionState !== 'connected' && agora - Math.max(par.criado, par.okEm || 0) > 20000) fecharPar(id);
  }
}
