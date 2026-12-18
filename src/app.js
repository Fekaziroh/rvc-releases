'use strict';
// Menu próprio do botão direito, atualização automática e a partida do app. Carregado por último.

// ------------------------------------------------------------ menu próprio (botão direito) e jeito de app
function ligarMenuProprio() {
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const t = e.target, pos = { x: e.clientX, y: e.clientY };
    const campo = t.closest('input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea');
    if (campo) return menuTexto(pos, campo);
    const tela = t.closest('.tela:not(.cam):not(.tela-aviso)');
    if (tela && (tela._visor || tela._video) && !t.closest('button, input, .tela-ctrl, canvas.risco')) return menuTela(pos, tela);
    const lk = t.closest('a.link');
    if (lk?._url) return UI.abrirMenu(pos, [{ texto: 'Abrir link', icone: icone('link'), acao: () => invoke('abrir_url', { url: lk._url }).catch(() => {}) },
      { texto: 'Copiar link', icone: icone('copiar'), acao: () => navigator.clipboard.writeText(lk._url).then(() => aviso('Link copiado.', 'ok')).catch(() => {}) }]);
    if (t.closest('#btn-mic')) return menuDispositivos(pos, 'audioinput');
    if (t.closest('#btn-fone')) return menuDispositivos(pos, 'audiooutput');
    const pessoa = t.closest('.pessoa[data-id], .membro[data-id], .t-pessoa[data-id], .sala-membros li[data-id], .conv-item[data-id]');
    if (pessoa) return menuPessoa(pos, pessoa.dataset.id, pessoa);
    const sala = t.closest('.sala-item[data-sala], .t-sala[data-sala]');
    if (sala?._sala) return menuSala(pos, sala._sala);
    // na tela inicial (fora dos cartões e botões): atalhos para servidores, conversas e configurações
    if (typeof noInicio !== 'undefined' && noInicio && t.closest('#tela-inicio') && !t.closest('button, a, .vidro, .doca, .cart, .ini-barra')) return menuCartoes(pos);
    // no fundo (entre as colunas ou com o meio recolhido): atalhos de aparência
    if (t === document.body || t === document.documentElement || t.classList?.contains('app') || t.classList?.contains('bolhas-cv')) return menuFundo(pos);
  });
  // sem arrastar imagens, sem zoom com Ctrl+roda, sem atalhos de navegador (F5, Ctrl+R, Ctrl+F...)
  document.addEventListener('dragstart', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); });
  addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    const atalho = ['f3', 'f5', 'f7', 'f12'].includes(k) || ((e.ctrlKey || e.metaKey) && (['r', 'f', 'p', 'u', 'g', 'j', 'h', 's', 'o', 'n', 't', '+', '-', '=', '0'].includes(k) || (e.shiftKey && ['i', 'c'].includes(k))));
    if (atalho) e.preventDefault();
    // Ctrl+1 início, Ctrl+2 servidor, Ctrl+3 mensagens (desligável em Aplicativo)
    if (e.ctrlKey && !e.shiftKey && !e.altKey && ['1', '2', '3'].includes(e.key) && eu.atalhosNum !== false && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      if (e.key === '1') mostrarInicio(true); else if (e.key === '3') abrirMensagens(); else if (noInicio) entrarNoServidor(); else if (st.modoMsgs) sairMensagens();
    }
  });
}

/** Botão direito no fundo: uma paletinha visual (tema, bolhas, botões, ícone, calmo). Fica aberta enquanto você mexe. */
const CORES_TEMA = { aero: ['#bfe3fb', '#eef8ff', '#1b8be0'], aqua: ['#7fd3f0', '#e6fbff', '#0a9fd8'], claro: ['#e9edf2', '#ffffff', '#8a95a3'], escuro: ['#0a141a', '#1b323d', '#6cc4e0'], grafite: ['#030303', '#2a2b30', '#9b9ca3'], ceu: ['#2f7fd6', '#ff9e5e', '#1d2a4c'], automatico: ['#f3f6fa', '#15171d', '#8a95a3'], cor: ['#1a2446', '#2e3a66', '#8fb4ff'], pers: ['#8b6cf0', '#12a4c8', '#ffc857'] };
// os que mudam sozinhos mostram o que fazem: o céu do dia à noite, claro/escuro, várias cores
function menuFundo(pos) {
  const p = el('div', 'paleta');
  const desenhar = () => {
    const mudar = (f) => () => { f(); aplicarAparencia(); salvarEmBreve(); if (typeof renderAparencia === 'function') renderAparencia(); desenhar(); };
    const linha = (rotulo, ...filhos) => { const l = el('div', 'paleta-linha'); l.append(el('span', 'paleta-rot', rotulo)); const g = el('div', 'paleta-itens'); g.append(...filhos); l.append(g); return l; };
    const temas = temasVisiveis().map(([k, nome]) => {
      const [c1, c2, c3] = k === 'cor' ? [corDoTema(), corDoTema(), corDoTema()] : CORES_TEMA[k] || CORES_TEMA.aero;
      const b = el('button', 'paleta-tema' + (eu.tema === k ? ' sel' : ''));
      b.type = 'button'; b.dataset.dica = nome; b.setAttribute('aria-label', nome);
      // orbe de vidro: brilho em cima, a cor de destaque acendendo embaixo, o fundo do tema no corpo
      b.style.setProperty('--t1', c1); b.style.setProperty('--t2', c2); b.style.setProperty('--t3', c3);
      b.onclick = mudar(() => { eu.tema = k; });
      return b;
    });
    const chip = (nome, ligado, dica, acao) => { const b = el('button', 'paleta-chip' + (ligado ? ' sel' : ''), nome); b.type = 'button'; if (dica) b.dataset.dica = dica; b.onclick = mudar(acao); return b; };
    // modo calmo não é um tipo de fundo: fica numa linha própria, com chave
    const calmo = el('div', 'paleta-calmo'); calmo.dataset.dica = 'Sem animações';
    const sw = el('button', 'sw'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', 'Modo calmo');
    chave(sw, !!eu.calmo); sw.onclick = mudar(() => { eu.calmo = !eu.calmo; });
    calmo.append(el('span', 'paleta-rot', 'Modo calmo'), sw);
    // topo: o título e o atalho para Aparência
    const topo = el('div', 'paleta-topo'); topo.append(el('b', '', 'Personalizar'));
    const mais = el('button', 'paleta-mais'); mais.type = 'button'; mais.dataset.dica = 'Mais em Aparência'; mais.setAttribute('aria-label', 'Aparência');
    mais.append(icone('engrenagem'));
    mais.onclick = () => { UI.fecharMenu(); abrirConfig('aparencia'); };
    topo.append(mais);
    const nomeTema = temasVisiveis().find(([k]) => k === eu.tema)?.[1] || '';
    // fundos com miniatura (o nome embaixo): dá para ver o que é antes de clicar
    const fundos = [['0', 'Padrão'], ['1', 'Céu'], ['3', 'Pasto'], ['4', 'Onda'], ['5', 'Cor']].map(([v, nome]) => {
      const b = el('button', 'paleta-fundo f' + v + (fundoAtual() === v ? ' sel' : '')); b.type = 'button';
      const am = el('span', 'amostra');
      if (v === '5') am.style.setProperty('--am', corFundo());
      b.append(am, el('span', '', nome));
      b.onclick = mudar(() => escolherFundo(v));
      return b;
    });
    // Cor: as cores prontas e uma à mão, sem sair do menu
    const coresFundo = () => {
      const g = el('div', 'paleta-cores-fundo'), amostra = () => fundos[4].querySelector('.amostra');
      const marcar = (x) => { for (const o of g.querySelectorAll('.grad-am')) o.classList.toggle('sel', o === x); };
      for (const [nome, c] of CORES_FUNDO) {
        const b = el('button', 'grad-am' + (corFundo() === c ? ' sel' : '')); b.type = 'button';
        b.style.background = 'linear-gradient(180deg, color-mix(in srgb, ' + c + ' 60%, #000), ' + c + ')'; b.dataset.dica = nome; b.setAttribute('aria-label', nome);
        b.onclick = () => { eu.fundoCor = c; aplicarTema(); aplicarFundoCor(); salvarEmBreve(); marcar(b); amostra().style.setProperty('--am', c); if (typeof renderFundoCor === 'function') renderFundoCor(); };
        g.append(b);
      }
      const livre = el('span', 'grad-livre'), inp = el('input'); inp.type = 'color'; inp.value = corFundo(); inp.setAttribute('aria-label', 'Outra cor'); livre.dataset.dica = 'Outra cor';
      ligarCor(inp, (c, fim) => { eu.fundoCor = c; aplicarTema(); aplicarFundoCor(); amostra().style.setProperty('--am', c); marcar(null); if (fim) { salvarEmBreve(); if (typeof renderFundoCor === 'function') renderFundoCor(); } });
      livre.append(inp); g.append(livre);
      return g;
    };
    // escolha entre dois: controle segmentado
    const seg = (...ops) => { const g = el('div', 'paleta-seg'); g.append(...ops.map(([nome, sel, acao]) => { const b = el('button', sel ? 'sel' : '', nome); b.type = 'button'; b.onclick = mudar(acao); return b; })); return g; };
    const lt = linha('Tema', ...temas);
    lt.firstChild.append(el('span', 'paleta-qual', nomeTema));
    p.replaceChildren(
      topo,
      lt,
      // os mesmos fundos de Aparência
      linha('Fundo', ...fundos),
      ...(fundoAtual() === '0' ? [Object.assign(linha('', chip('Bolhas', eu.bolhas !== false, null, () => { eu.bolhas = eu.bolhas === false; if (eu.bolhas) eu.parados = (eu.parados || []).filter((x) => x !== 'bolhas'); }), chip('Gradiente', eu.fundoGrad === true, null, () => { eu.fundoGrad = eu.fundoGrad !== true; })), { className: 'paleta-linha paleta-sub' })] : []),
      ...(fundoAtual() === '5' ? [Object.assign(linha('', coresFundo()), { className: 'paleta-linha paleta-sub' })] : []),
      ...(['1', '3'].includes(fundoAtual()) ? [Object.assign(linha('', chip('Hora do dia', eu.horaDia !== false, 'Desligada: sempre de dia', trocarHoraDia)), { className: 'paleta-linha paleta-sub' })] : []),
      linha('Botões', seg(['Padrão', eu.botoes !== 'gel', () => { eu.botoes = 'padrao'; }], ['Gel', eu.botoes === 'gel', () => { eu.botoes = 'gel'; }])),
      calmo);
    [...p.querySelectorAll('.paleta-seg button')].find((b) => b.textContent === 'Gel')?.classList.add('am-gel');
  };
  desenhar();
  // ao abrir, as linhas entram uma depois da outra (só na primeira vez; trocar algo redesenha sem animar)
  if (!UI.semMovimento()) [...p.children].forEach((x, i) => UI.animar(x, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 30 + i * 35, easing: UI.SUAVE, fill: 'backwards' }));
  UI.abrirMenu(pos, [{ elemento: p }]);
}

function menuPessoa(pos, id, ancora) {
  if (id.startsWith('g:')) return menuGrupo(pos, id);
  if (id === eu.id) return UI.abrirMenu(pos, [{ texto: 'Editar perfil', icone: icone('pessoa'), acao: () => abrirConfig('perfil') }, { texto: 'Mudar apelido', icone: icone('lapis'), acao: () => abrirApelido(eu.id) }]);
  const par = st.pares.get(id);
  const p = st.presenca.get(id) || (par && { id, nome: par.nome, cor: corValida(par.cor) });
  // o mais usado numa fileira de ícones; o resto em grupos que abrem no lugar do menu (a lista inteira cansava)
  const conversa = eu.dms[id] ? { texto: 'Conversa', icone: icone('balao'), sub: [itemMarcarLida(id), itemFixarConv(id), itemSilenciar(convDm(id)),
    { texto: 'Limpar conversa', icone: icone('lixo'), perigo: true, acao: () => limparConversa(convDm(id)) }] } : null;
  if (!p) {
    const c = eu.conhecidos[id];
    if (!c && eu.dms[id]) return UI.abrirMenu(pos, [{ texto: 'Mensagem', icone: icone('balao'), acao: () => abrirDm(id) }, itemMarcarLida(id), itemFixarConv(id),
      { texto: 'Limpar conversa', icone: icone('lixo'), acao: () => limparConversa(convDm(id)) },
      '-', { texto: 'Remover da lista', icone: icone('fechar'), perigo: true, acao: () => removerDaConversas(id) }]);
    if (!c) return;
    // offline: quem pode, tira da lista de todos (ou bane); "Remover da lista" é só aqui
    const mod = podeExpulsar(eu.id, id) && (noGeral() || srvExtra(st.srv)?.vistos.includes(id))
      ? [{ texto: noGeral() ? 'Tirar da lista de todos' : 'Expulsar do servidor', icone: icone('portaSair'), perigo: true, acao: () => expulsar(id, false) },
        { texto: 'Banir do servidor', icone: icone('escudo'), perigo: true, acao: () => expulsar(id, true) }] : [];
    UI.abrirMenu(pos, [
      { acoes: [{ texto: 'Mensagem', icone: icone('balao'), acao: () => abrirDm(id) }, { texto: 'Ver perfil', icone: icone('pessoa'), acao: () => abrirCartaoPerfil({ id, ...c, offline: true }, ancora) }] },
      itemAvisoOnline(id), conversa,
      '-', { texto: 'Remover da minha lista', icone: icone('fechar'), acao: () => removerConhecido(id) }, ...mod]);
    return;
  }
  const amigo = eu.amizade.amigos.includes(id), pedido = eu.amizade.env.includes(id);
  const acoes = [{ texto: 'Mensagem', icone: icone('balao'), acao: () => abrirDm(id) },
    p.porta && !(st.sala && p.sala === st.sala) && { texto: 'Chamar', icone: icone('telefone'), acao: () => chamar(p) },
    { texto: 'Ver perfil', icone: icone('pessoa'), acao: () => abrirCartaoPerfil(p, ancora) },
    p.porta && { texto: 'Cutucar', icone: icone('cutucar'), acao: () => cutucar(p) },
    !amigo && !pedido && p.porta && { texto: eu.amizade.rec.includes(id) ? 'Aceitar amizade' : 'Adicionar amigo', icone: icone('pessoaMais'), acao: () => pedirAmizade(p) }];
  const itens = [{ acoes }];
  if (p.sala && !p.privada && p.sala !== st.sala) itens.push({ texto: `Entrar no ${p.salaNome || p.sala}`, icone: icone('altoFalante'), acao: () => entrarSala(p.sala, p.salaNome || p.sala) });
  if (conversa) itens.push(conversa);
  const mais = [itemAvisoOnline(id),
    tagDe(id) && { texto: 'Copiar nome de usuário', icone: icone('copiar'), acao: () => navigator.clipboard.writeText('@' + tagDe(id)).then(() => aviso('Copiado.', 'ok')).catch(() => {}) },
    p.porta && chaveGiphy() && { texto: 'Enviar chave do GIF', icone: icone('figurinha'), acao: () => enviarChaveGif(p) },
    (amigo || pedido) && { texto: amigo ? 'Desfazer amizade' : 'Cancelar pedido de amizade', icone: icone('fechar'), perigo: true, acao: () => desfazerAmizade(p) }].filter(Boolean);
  if (mais.length) itens.push({ texto: 'Mais', icone: icone('lista'), sub: mais });
  // servidor: apelido, mover, tirar, expulsar e banir (só aparece para quem pode alguma coisa)
  const srv = [];
  if (podeApelidar(eu.id, id)) srv.push({ texto: 'Mudar apelido', icone: icone('lapis'), acao: () => abrirApelido(id) });
  if (p.sala && !p.privada && p.porta && pode('mover')) {
    const outras = salasVisiveis().filter((s) => s.id !== p.sala);
    if (outras.length) srv.push({ texto: 'Mover para', icone: icone('altoFalante'), sub: outras.map((s) => ({ texto: s.nome, icone: icone('altoFalante'), acao: () => moverPessoa(p, s) })) });
    srv.push({ texto: 'Tirar da sala', icone: icone('sair'), perigo: true, acao: () => moverPessoa(p, null) });
  }
  if (podeExpulsar(eu.id, id) && doServidor(p)) {
    if (!noGeral()) srv.push({ texto: 'Expulsar do servidor', icone: icone('portaSair'), perigo: true, acao: () => expulsar(id, false) });
    srv.push({ texto: 'Banir do servidor', icone: icone('escudo'), perigo: true, acao: () => expulsar(id, true) });
  }
  if (srv.length === 1) itens.push(srv[0]); else if (srv.length) itens.push({ texto: 'Servidor', icone: icone('escudo'), sub: srv });
  if (par) {
    itens.push('-');
    if (podePassarControle()) itens.push(jogadorDe(id) ? { texto: 'Tirar o controle', icone: icone('controle'), acao: () => tirarControle(id) } : { texto: 'Passar o controle', icone: icone('controle'), acao: () => passarControle(id) });
    itens.push({ volume: { rotulo: `Volume de ${p.nome}`, valor: st.volumes[id] ?? 100, aoMudar: (v) => definirVolume(id, v) } });
    const sil = st.silenciados.has(id);
    itens.push({ texto: 'Silenciar só para mim', icone: icone('somPcOff'), marcado: sil, acao: () => { if (sil) st.silenciados.delete(id); else st.silenciados.add(id); aplicarSilencios(); render(); } });
  }
  UI.abrirMenu(pos, itens);
}

function moverPessoa(p, sala) {
  enviarDireto(p.ip, p.porta, sala ? { tipo: 'mover', salaId: sala.id, salaNome: sala.nome, de_sala: p.sala } : { tipo: 'tirar', de_sala: p.sala });
  registrar('info', sala ? `moveu alguém para ${sala.nome}` : 'tirou alguém da sala');
  // vai para o registro de auditoria do servidor da sala (só quando é o servidor que está à vista, o do registro que eu assino)
  if (servidorDoCanal(p.sala) === (st.srv || 'geral')) {
    const de = salasVisiveis().find((s) => s.id === p.sala)?.nome || '';
    publicarServidor(() => {}, sala ? ['moveu', nomeNoServidor(p.id, p.nome || ''), sala.nome] : ['tirou-sala', nomeNoServidor(p.id, p.nome || ''), de], false, true).catch(() => {});
  }
}
/** Alguém do grupo te moveu ou te tirou da sala. Só vale para a sala em que você está agora. */
function receberMover(m) {
  const quem = st.presenca.get(m.de)?.nome || 'Alguém';
  if (!st.sala || st.privada || m.de_sala !== st.sala || !podeNoServidor(st.salaSrv || 'geral', 'mover', m.de)) return; // permissão no servidor da sala, não no que está à vista
  if (m.tipo === 'tirar') { sairSala(); aviso(`${quem} tirou você da sala.`); return; }
  const id = texto(m.salaId, 64), nome = texto(m.salaNome, 40);
  if (!id || id.startsWith('p-')) return;
  aviso(`${quem} moveu você para ${nome || id}.`);
  entrarSala(id, nome || id);
}

/** Guarda o volume da pessoa (100% não precisa guardar). */
function guardarVolume(id, v) {
  if (!idOk(id)) return;
  if (v === 100) delete eu.volPes[id]; else eu.volPes[id] = v;
  salvarEmBreve();
}
function definirVolume(id, v) {
  st.volumes[id] = v;
  guardarVolume(id, v);
  for (const a of $('audios').children) if (a.dataset.par === id) aplicarVolumePar(a);
  const r = st.membros.get(id)?.querySelector('input[type=range]');
  if (r) r.value = v;
}

function menuSala(pos, s) {
  UI.abrirMenu(pos, [
    s.id === st.sala
      ? { texto: 'Sair da sala', icone: icone('sair'), perigo: true, acao: () => sairSala() }
      : { texto: `Entrar no ${s.nome}`, icone: icone('altoFalante'), acao: () => entrarSala(s.id, s.nome) },
    { texto: 'Conversa', icone: icone('balao'), acao: () => abrirChatSala(s) },
    ...(s.fixo && podeGerenciar() ? [{ texto: 'Renomear', icone: icone('lapis'), acao: () => abrirRenomear(s) }] : []),
    itemSilenciar('s:' + s.id),
    { texto: 'Limpar conversa', icone: icone('lixo'), acao: () => limparConversa('s:' + s.id) },
    ...(s.fixo && podeGerenciar() ? ['-', { texto: 'Excluir canal', icone: icone('lixo'), perigo: true, acao: () => excluirCanal(s) }] : []),
  ]);
}

/** Botão direito no microfone ou no fone: trocar o aparelho sem abrir as configurações. */
async function menuDispositivos(pos, tipo) {
  let lista = [];
  try { lista = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const mic = tipo === 'audioinput';
  const atual = mic ? eu.mic : eu.saida;
  const escolher = (id) => {
    if (mic) { eu.mic = id; trocarMic(); } else { eu.saida = id; aplicarSaida(); }
    salvarEmBreve();
  };
  const itens = [{ rotulo: mic ? 'Microfone' : 'Saída de áudio' }, { texto: 'Padrão do Windows', marcado: !atual, acao: () => escolher('') }];
  for (const d of lista) {
    if (d.kind !== tipo || d.deviceId === 'default' || d.deviceId === 'communications') continue;
    itens.push({ texto: d.label || 'Sem nome', marcado: d.deviceId === atual, acao: () => escolher(d.deviceId) });
  }
  itens.push('-', { texto: mic ? 'Testar microfone' : 'Configurações de áudio', icone: icone(mic ? 'mic' : 'engrenagem'), acao: () => abrirConfig('voz') });
  UI.abrirMenu(pos, itens);
}

function menuTexto(pos, c) {
  const sel = c.selectionStart != null && c.selectionStart !== c.selectionEnd;
  const so = c.readOnly || c.disabled;
  UI.abrirMenu(pos, [
    { texto: 'Recortar', desativado: !sel || so, acao: () => { c.focus(); document.execCommand('cut'); } },
    { texto: 'Copiar', desativado: !sel, acao: () => { c.focus(); document.execCommand('copy'); } },
    { texto: 'Colar', desativado: so, acao: async () => {
      c.focus();
      try { const t = await navigator.clipboard.readText(); c.setRangeText(t, c.selectionStart, c.selectionEnd, 'end'); c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); } catch {}
    } },
    '-',
    { texto: 'Selecionar tudo', acao: () => { c.focus(); c.select(); } },
  ]);
}

// ------------------------------------------------------------ atualização automática
/** Procura versão nova. Com "versões experimentais" ligado, olha também as experimentais.
 *  Devolve o número dela, "" se não há, ou null se não deu para procurar. */
async function verificarAtualizacao(manual = false) {
  if (!manual && !eu.atualizar.auto) return '';
  try {
    let nova = null;
    if (eu.atualizar.experimentais) {
      const mais = (await listarVersoes(true))[0];
      if (mais && compararVersao(mais.versao, st.versao) > 0) nova = { versao: mais.versao, especifica: true };
    } else {
      const r = await invoke('verificar_atualizacao', { versao: null });
      if (r.nova) nova = { versao: r.nova, especifica: false };
    }
    // mesma versão publicada de novo (experimental com melhorias): o número da compilação subiu
    let melhoria = false;
    if (!nova) {
      try { const meu = await invoke('build_app'); if (meu > 0) melhoria = (await invoke('build_publicado')) > meu; }
      catch (e) { registrar('aviso', 'procurar melhorias: ' + e); }
    }
    if (melhoria && !st.buildNovo) setTimeout(UI.pulsar, 300);
    st.buildNovo = melhoria;
    st.atualizacao = nova;
    st.ultimaBusca = Date.now();
    const chip = $('btn-versao');
    if (nova && !chip.classList.contains('tem-nova')) setTimeout(UI.pulsar, 300); // avisa uma vez que chegou versão nova
    chip.classList.toggle('tem-nova', !!nova);
    $('versao-txt').textContent = nova ? nova.versao : st.versao;
    chip.title = nova ? `Atualizar para a ${nova.versao}` : `Versão ${st.versao}`; $('marca-icone').classList.toggle('tem-nova', !!nova); $('marca-icone').classList.toggle('tem-build', melhoria);
    $('marca-icone').dataset.dica = nova ? `RVC! ${nova.versao} disponível|Clique para atualizar` : melhoria ? `Melhorias na ${st.versao}|Clique para atualizar` : `RVC! ${st.versao}|Clique para procurar atualização`;
    pintarVersaoLogo();
    if (nova) registrar('info', `versão nova disponível: ${nova.versao}`);
    else if (melhoria) registrar('info', `melhorias publicadas na ${st.versao}`);
    return nova?.versao || '';
  } catch (e) { registrar('aviso', 'procurar atualização: ' + e); return null; } // sem internet: tenta depois
}

async function instalarAtualizacao() {
  const chip = $('btn-versao');
  if (chip.disabled || !st.atualizacao) return;
  if (st.sala) aviso('Atualizando: você sai da sala por alguns segundos.');
  chip.disabled = true;
  $('versao-txt').textContent = 'baixando…';
  const vl = $('versao-logo'); if (vl) vl.textContent = 'baixando…';
  try { await invoke('instalar_atualizacao', { versao: st.atualizacao.especifica ? st.atualizacao.versao : null }); }
  catch (e) {
    chip.disabled = false;
    $('versao-txt').textContent = st.atualizacao?.versao || st.versao;
    pintarVersaoLogo();
    aviso('A atualização falhou. Tente de novo mais tarde.', true);
    registrar('erro', 'atualização: ' + e);
  }
}
setTimeout(verificarAtualizacao, 8000);
// confere a cada 10 min se já passou o intervalo escolhido
setInterval(() => { if (Date.now() - st.ultimaBusca > eu.atualizar.horas * 3600000) verificarAtualizacao(); }, 600000);

// ------------------------------------------------------------ atualização obrigatória
// Versão publicada com -Obrigatoria: todo mundo instala, mesmo com a atualização automática desligada e sem as
// experimentais (é o que leva uma correção de segurança a todos). Também vale para uma compilação nova da mesma versão.
// Como acontece: com a janela aberta, um aviso em cima conta 30 s (com "Atualizar agora"); com o app escondido na
// bandeja, instala direto; numa chamada ou ao vivo, espera você sair e só então começa a contagem.
const OBRIG_SEG = 30;
async function procurarObrigatoria() {
  if (st.obrig?.instalando) return;
  if (!(await invoke('build_app').catch(() => 0))) return; // compilação de teste (cópias, RVC teste): nunca instala por cima
  let lista;
  try { lista = await listarVersoes(true); } catch (e) { registrar('aviso', 'procurar atualização obrigatória: ' + e); return; }
  const novas = lista.filter((v) => compararVersao(v.versao, st.versao) > 0).slice(0, 6); // da mais nova para a mais antiga
  let alvo = null;
  for (const v of novas) {
    try { if ((await invoke('info_versao', { versao: v.versao })).obrigatoria) { alvo = v.versao; break; } } catch {}
  }
  if (alvo) {
    // a mais nova a partir da obrigatória que este PC receberia (oficial, ou experimental para quem recebe as experimentais)
    alvo = novas.find((v) => (eu.atualizar.experimentais || !v.exp) && compararVersao(v.versao, alvo) >= 0)?.versao || alvo;
  } else if (lista.some((v) => v.versao === st.versao)) {
    // a mesma versão publicada de novo como obrigatória (correção urgente): instala a compilação nova
    try {
      const meu = await invoke('build_app'), i = await invoke('info_versao', { versao: st.versao });
      if (meu > 0 && i.obrigatoria && i.build > meu) alvo = st.versao;
    } catch {}
  }
  if (!alvo || st.obrig?.versao === alvo) return;
  registrar('info', `atualização obrigatória: ${alvo}`);
  st.obrig = { versao: alvo, falta: OBRIG_SEG, instalando: false };
  cuidarObrigatoria();
}
/** A cada segundo, enquanto há uma obrigatória: espera a chamada e a live acabarem, conta e instala. */
function cuidarObrigatoria() {
  const o = st.obrig;
  if (!o || o.instalando) return;
  clearTimeout(o.timer);
  const ocupado = !!st.sala || (typeof transmitindo === 'function' && transmitindo());
  if (ocupado) o.falta = OBRIG_SEG; // a contagem recomeça quando a chamada acabar
  else if (document.hidden) o.falta = 0; // app escondido: ninguém está usando, instala já
  else o.falta--;
  avisoObrigatoria(ocupado);
  if (o.falta <= 0) { instalarObrigatoria(); return; }
  o.timer = setTimeout(cuidarObrigatoria, 1000);
}
function avisoObrigatoria(ocupado) {
  const o = st.obrig;
  let b = $('aviso-obrig');
  if (!b) {
    b = el('div', 'aviso-pop info aviso-obrig'); b.id = 'aviso-obrig'; b.setAttribute('role', 'status'); b.popover = 'manual';
    const orbe = el('span', 'aviso-orbe'); orbe.append(icone('baixar'));
    const agora = el('button', 'btn pequeno primario', 'Atualizar agora'); agora.type = 'button';
    agora.onclick = () => instalarObrigatoria();
    b.append(orbe, el('span', 'aviso-txt'), agora);
    document.body.append(b);
  }
  b.querySelector('.aviso-txt').textContent = o.instalando ? `Baixando a ${o.versao}…`
    : ocupado ? `Atualização obrigatória (${o.versao}): instala quando você sair da chamada`
    : `Atualização obrigatória (${o.versao}) em ${Math.max(0, o.falta)} s`;
  b.querySelector('button').hidden = !!o.instalando;
  // por cima de qualquer diálogo aberto depois (as Configurações, por exemplo)
  try { if (!b.matches(':popover-open') || document.querySelector('dialog[open]')) { if (b.matches(':popover-open')) b.hidePopover(); b.showPopover(); } } catch {}
}
async function instalarObrigatoria() {
  const o = st.obrig;
  if (!o || o.instalando) return;
  clearTimeout(o.timer);
  o.instalando = true;
  avisoObrigatoria(false);
  try { await invoke('instalar_atualizacao', { versao: o.versao }); } // fecha e reabre o app na versão nova
  catch (e) {
    registrar('erro', `atualização obrigatória ${o.versao}: ${e}`);
    aviso('A atualização falhou. Tente de novo mais tarde.', true);
    $('aviso-obrig')?.remove();
    st.obrig = null; // tenta de novo na próxima busca
  }
}
setTimeout(procurarObrigatoria, 15000);
setInterval(procurarObrigatoria, 3600000); // de hora em hora, com ou sem a atualização automática ligada

// Esc fecha o que estiver aberto no meio: primeiro uma conversa; depois a própria aba do meio.
// Menus, cartões, emojis, diálogos e imagens fecham com o Esc deles (este não faz nada quando um deles está aberto).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (e.shiftKey && !e.target.closest?.('input, textarea, [contenteditable="true"]') && !document.querySelector('dialog[open], .menu-app:not(.oculto)')) { e.preventDefault(); marcarTudoLido(); return; }
  // live em tela cheia: o Esc sai da tela cheia (a janela em tela cheia segurava o Esc)
  if (document.fullscreenElement) { e.preventDefault(); document.exitFullscreen().catch(() => {}); return; }
  const aberto = document.querySelector('dialog[open], .menu-app:not(.oculto), #cartao-perfil:not(.oculto), .painel-emoji, .ver-imagem, .dlg-recorte')
    || document.fullscreenElement
    // num campo com texto, o Esc é do campo; o campo de mensagem vazio não segura
    || (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && (document.activeElement.value || !document.activeElement.closest('.escrever')));
  if (aberto) return;
  if (st.modoMsgs && (st.dm || st.verSala)) { st.dm = null; st.verSala = null; render(); return; } // primeiro fecha a conversa (fica a tela das mensagens)
  if (st.modoMsgs) { st.modoMsgs = false; st.dm = null; st.verSala = null; render(); mostrarInicio(true); return; } // mensagens abertas: volta ao início
  if (st.dm || st.verSala) { fecharDm(); return; }
  if (!document.querySelector('.app').classList.contains('mr')) alternarColuna('meio');
}, true);

// Enter num campo de diálogo confirma (o padrão do navegador apertava o primeiro botão, que é o Cancelar)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.target.tagName !== 'INPUT') return;
  const ok = e.target.closest('dialog form[method="dialog"]')?.querySelector('button[value="ok"]');
  if (!ok) return;
  e.preventDefault();
  ok.click();
});

// Alt+↑ / Alt+↓: conversa de cima / de baixo na lista de Conversas; com Shift, a próxima não lida
document.addEventListener('keydown', (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  if (document.querySelector('dialog[open]') || typeof dmsRecentes !== 'function') return;
  const lista = dmsRecentes().map(([id, d]) => ({ id, nl: d.nl }));
  if (!lista.length) return;
  e.preventDefault();
  const passo = e.key === 'ArrowUp' ? -1 : 1, agora = lista.findIndex((x) => x.id === st.dm);
  for (let k = 1; k <= lista.length; k++) {
    const i = agora < 0 ? (passo > 0 ? k - 1 : lista.length - k) : (agora + passo * k + lista.length * k) % lista.length;
    if (!e.shiftKey && agora >= 0 && (agora + passo < 0 || agora + passo >= lista.length)) return; // sem dar a volta
    if (e.shiftKey && !lista[i].nl) continue;
    if (lista[i].id !== st.dm) abrirDm(lista[i].id);
    return;
  }
});

// ------------------------------------------------------------ atalhos: Ctrl+K busca, Ctrl+Shift+M microfone, Ctrl+Shift+D fone
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.repeat) return;
  const k = e.key.toLowerCase();
  // com um atalho global igual, quem age é o global (senão mutava e desmutava no mesmo toque)
  const global = (x) => { const a = atalhoGlobalDe(x); return a && a.vk === vkDe(e) && a.mods === ((e.ctrlKey ? 1 : 0) | (e.altKey ? 2 : 0) | (e.shiftKey ? 4 : 0)); };
  if (k === 'k' && !e.shiftKey) { e.preventDefault(); abrirBuscaRapida(); }
  else if (k === 'f' && !e.shiftKey && !document.querySelector('dialog[open]')) {
    e.preventDefault();
    const b = [$('btn-dm-buscar'), $('btn-sala-buscar')].find((x) => x?.offsetParent && !x.disabled);
    if (b) b.click(); else abrirBuscaRapida();
  }
  else if (k === ',' && !e.shiftKey && !document.querySelector('dialog[open]')) { e.preventDefault(); abrirConfig(eu.nome ? 'voz' : 'perfil'); }
  else if (k === 'm' && e.shiftKey) { e.preventDefault(); if (!(st.sala && global('mic'))) $('btn-mic').click(); }
  else if (k === 'd' && e.shiftKey) { e.preventDefault(); if (!(st.sala && global('fone'))) $('btn-fone').click(); }
  else if (!e.shiftKey && (k === '/' || e.code === 'Slash' || e.code === 'IntlRo' || e.code === 'NumpadDivide')) { e.preventDefault(); mostrarAtalhos(); }
});
/** Ctrl+/: os atalhos do teclado. */
function mostrarAtalhos() {
  if (document.querySelector('.dlg-atalhos')) return;
  const lista = [
    ['Ctrl+K', 'Buscar'], ['Ctrl+F', 'Buscar na conversa'], ['Ctrl+1 · 2 · 3', 'Início · Servidor · Mensagens'],
    ['Alt+↑ · Alt+↓', 'Conversa de cima · de baixo'], ['Alt+Shift+↑ · ↓', 'Próxima não lida'], ['Shift+Esc', 'Marcar tudo como lido'],
    ['↑', 'Editar a última mensagem'], [':nome', 'Emoji pelo nome'], ['@nome', 'Mencionar'], ['Ctrl+B · I · U', 'Negrito · itálico · sublinhado'], ['Botão direito no Enviar', 'Enviar mais tarde'], ['Esc', 'Fechar'],
    ['Ctrl+Shift+M', 'Microfone'], ['Ctrl+Shift+D', 'Fone'], ['Shift+F10', 'Menu do item'], ['Ctrl+,', 'Configurações'], ['Ctrl+/', 'Atalhos'],
  ];
  const d = el('dialog', 'dlg-pequeno dlg-atalhos');
  const f = el('form', 'dlg'); f.method = 'dialog';
  const fechar = el('button', 'fechar'); fechar.value = 'x'; fechar.title = 'Fechar'; fechar.setAttribute('aria-label', 'Fechar');
  fechar.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>';
  const g = el('div', 'grade-atalhos');
  for (const [t, o] of lista) g.append(el('span', 'tecla', t), el('span', '', o));
  // as marcas de formatação do chat, com o resultado ao lado
  const fmt = el('div', 'grade-atalhos');
  for (const [marca, tag, txt] of [['**texto**', 'strong', 'Negrito'], ['*texto*', 'em', 'Itálico'], ['__texto__', 'u', 'Sublinhado'], ['~~texto~~', 's', 'Riscado'], ['`texto`', 'code', 'Código'], ['||texto||', 'span', 'Spoiler'], ['> texto', 'span', 'Citação'], ['# texto', 'b', 'Título'], ['-# texto', 'small', 'Texto miúdo'], ['- texto', 'span', 'Lista'], ['1. texto', 'span', 'Lista numerada']]) {
    fmt.append(el('span', 'tecla', marca), el(tag, '', txt));
  }
  f.append(el('h2', '', 'Atalhos do teclado'), fechar, g, el('h3', 'sub-atalhos', 'Formatação'), fmt);
  d.append(f); document.body.append(d);
  d.addEventListener('close', () => setTimeout(() => d.remove(), 300));
  d.showModal();
}

/** Ctrl+K: acha sala, pessoa, @tag ou conversa e vai direto. */
function abrirBuscaRapida() {
  if (document.querySelector('dialog[open]') || !$('boas-vindas').classList.contains('oculto')) return;
  const d = el('dialog', 'dlg-busca');
  const inp = el('input'); inp.placeholder = 'Buscar salas, pessoas e mensagens'; inp.setAttribute('aria-label', 'Buscar'); inp.spellcheck = false;
  const ul = el('ul', 'busca-lista'); ul.setAttribute('role', 'listbox');
  const ulMsgs = el('ul', 'busca-lista busca-msgs'); // mensagens de todos os canais de texto e conversas
  d.append(inp, ul, ulMsgs);
  document.body.append(d);
  let vezMsg = 0, tMsg = null;
  const cacheArq = new Map(); // histórico lido, enquanto a busca está aberta
  d.addEventListener('close', () => { vezMsg++; clearTimeout(tMsg); cacheArq.clear(); }); // fechou: a busca que estava rodando para de ler o disco
  const buscarMsgs = () => {
    clearTimeout(tMsg);
    const q = inp.value.trim(), minha = ++vezMsg;
    if (q.length < 2) { ulMsgs.replaceChildren(); return; }
    tMsg = setTimeout(async () => {
      const res = await buscarMensagens(convsDaBusca(), q, () => minha !== vezMsg, cacheArq);
      if (minha !== vezMsg) return;
      ulMsgs.replaceChildren(...(res.length ? [el('li', 'busca-sec', 'Mensagens')] : []), ...res.slice(0, 12).map((x) => { const li = itemResultado(x, q, true); li.onclick = () => { d.close(); irParaResultado(x); }; return li; }));
    }, 220);
  };
  let itens = [], sel = 0;
  const sem = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const todos = () => {
    const r = [];
    for (const s of salasVisiveis()) r.push({ nome: s.nome, sub: s.membros.length ? s.membros.map((m) => m.nome).join(', ') : 'Sala', ic: icone('altoFalante'), acao: () => entrarSala(s.id, s.nome) });
    const vistos = new Set();
    for (const p of pessoasVisiveis()) {
      if (p.id === eu.id) continue;
      vistos.add(p.id);
      const t = tagDe(p.id);
      r.push({ nome: p.nome, sub: t ? '@' + t : 'Online', chave: t, ic: avatar(p, 'p'), acao: () => abrirMensagens(p.id) });
    }
    for (const [id, c] of dmsRecentes()) {
      if (vistos.has(id)) continue;
      r.push({ nome: c.nome, sub: id.startsWith('g:') ? 'Grupo' : 'Conversa', ic: id.startsWith('g:') ? avatarGrupo(c, 'p') : avatar({ ...(eu.conhecidos[id] || {}), id, nome: c.nome, cor: c.cor }, 'p'), acao: () => abrirMensagens(id) });
    }
    // seções das Configurações: só aparecem buscando ("tema", "microfone", "radmin"...)
    const chaves = { perfil: 'foto nome bio banner moldura', voz: 'microfone mic fone saida camera ruido apertar falar', aparencia: 'tema fundo ceu bolhas cor escuro claro grafite',
      sons: 'som aviso volume pacote', aplicativo: 'atualizacao idioma iniciar windows privacidade gif atalho', rede: 'radmin ipv6 tailscale vpn conexao codigo', sobre: 'versao novidades notas' };
    for (const b of document.querySelectorAll('#dlg-config .config-aba[data-sec]')) {
      const sec = b.dataset.sec, nome = b.querySelector('b')?.textContent || sec;
      r.push({ nome, sub: b.querySelector('small')?.textContent || '', chave: sem(nome + ' ' + (chaves[sec] || '')), soBusca: true, ic: icone(ICONES_CFG[sec] || 'engrenagem'), acao: () => abrirConfig(sec) });
    }
    return r;
  };
  const base = todos();
  const desenhar = () => {
    const q = sem(inp.value.trim().replace(/^@/, ''));
    itens = (q ? base.filter((i) => sem(i.nome).includes(q) || (i.chave && i.chave.includes(q))) : base.filter((i) => !i.soBusca)).slice(0, 8);
    sel = Math.min(sel, Math.max(0, itens.length - 1));
    ul.replaceChildren(...itens.map((i, n) => {
      const li = el('li', 'busca-item' + (n === sel ? ' sel' : ''));
      li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(n === sel));
      const txt = el('div', 'busca-txt');
      txt.append(el('b', '', i.nome), el('small', '', i.sub));
      li.append(i.ic, txt);
      li.onmousemove = () => { if (sel !== n) { sel = n; desenhar(); } };
      li.onclick = () => ir(i);
      return li;
    }));
    if (!itens.length) { const li = el('li', 'busca-nada'); li.append(estadoVazio('lupa', 'Nada encontrado', 'pequeno')); ul.append(li); }
  };
  const ir = (i) => { d.close(); i.acao(); };
  inp.oninput = () => { sel = 0; desenhar(); buscarMsgs(); };
  inp.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (itens.length) { sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length; desenhar(); } }
    else if (e.key === 'Enter' && itens[sel]) { e.preventDefault(); ir(itens[sel]); }
  };
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => setTimeout(() => d.remove(), 200));
  desenhar();
  d.showModal();
  inp.focus();
}

window.addEventListener('beforeunload', () => { if (st.sala) sairSala(); });
iniciar().catch((e) => { aviso('Erro ao iniciar o RVC!. Feche e abra de novo.', true); registrar('erro', 'iniciar: ' + e); });

// ------------------------------------------------------------ tela inicial: casinha volta para ela
$('btn-inicio').append(icone('casa'));
$('btn-inicio').onclick = () => mostrarInicio(true);
mostrarInicio(true, false); // o app sempre abre no início

// ------------------------------------------------------------ arrastar alguém de uma sala para outra (o mesmo "Mover para" do menu)
(() => {
  let arr = null, soltouEm = 0; // arr: { id, li, x, y, fantasma, alvo }
  addEventListener('click', (e) => { if (performance.now() - soltouEm < 300) { e.stopPropagation(); e.preventDefault(); } }, true); // o soltar não vale como clique na sala
  const salaSob = (x, y) => document.elementFromPoint(x, y)?.closest('.sala-item[data-sala]');
  document.addEventListener('pointerdown', (e) => {
    const li = e.button === 0 && e.target.closest?.('.sala-membros li[data-id]');
    if (!li || e.target.closest('.tag-vivo') || !pode('mover')) return;
    arr = { id: li.dataset.id, li, x: e.clientX, y: e.clientY, de: li.closest('.sala-item')?.dataset.sala };
  });
  addEventListener('pointermove', (e) => {
    if (!arr) return;
    if (!arr.fantasma) {
      if (Math.hypot(e.clientX - arr.x, e.clientY - arr.y) < 6) return;
      const r = arr.li.getBoundingClientRect();
      arr.fantasma = arr.li.cloneNode(true); arr.fantasma.className = 'arrastando-membro';
      arr.fantasma.style.width = r.width + 'px';
      arr.dx = arr.x - r.left; arr.dy = arr.y - r.top;
      document.body.append(arr.fantasma); arr.li.classList.add('saindo-membro');
    }
    arr.fantasma.style.translate = `${e.clientX - arr.dx}px ${e.clientY - arr.dy}px`;
    const s = salaSob(e.clientX, e.clientY), alvo = s && s.dataset.sala !== arr.de ? s : null;
    if (alvo !== arr.alvo) { arr.alvo?.classList.remove('alvo-soltar'); alvo?.classList.add('alvo-soltar'); arr.alvo = alvo; }
  });
  const fim = () => {
    if (!arr) return;
    const { id, fantasma, alvo, li } = arr; arr = null;
    if (!fantasma) return;
    fantasma.remove(); li.classList.remove('saindo-membro'); alvo?.classList.remove('alvo-soltar');
    soltouEm = performance.now();
    const s = alvo?._sala;
    if (!s) return;
    if (id === eu.id) return entrarSala(s.id, s.nome);
    const p = st.presenca.get(id);
    if (p?.sala && !p.privada && p.porta) moverPessoa(p, s);
  };
  addEventListener('pointerup', fim);
  addEventListener('pointercancel', () => { if (arr?.fantasma) { arr.fantasma.remove(); arr.li.classList.remove('saindo-membro'); arr.alvo?.classList.remove('alvo-soltar'); } arr = null; });
})();
