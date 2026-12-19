'use strict';
// Desenho da tela principal: salas, pessoas, membros, barra da live, cartão de perfil e chamadas.

// ------------------------------------------------------------ desenhar a interface
function render() {
  if ((st.sala || null) !== st.salaBandeja) sincronizarBandeja(); // entrou ou saiu da chamada: "Sair da chamada" na bandeja
  if (typeof sincronizarTeclas === 'function') sincronizarTeclas(); // (só manda quando muda)
  if (typeof renderInicioTela === 'function') renderInicioTela();
  if (typeof renderDocaServidor === 'function') renderDocaServidor();
  if (bv.passo === 6 && !$('boas-vindas').classList.contains('oculto')) renderBvPronto();
  renderGrupo();
  renderEu();
  renderSalas();
  renderPessoas();
  renderOffline();
  mostrarFaixas();
  aplicarColunas();

  document.documentElement.classList.toggle('modo-msgs', !!st.modoMsgs);
  // chamada privada acontece fora do servidor: a tela é só dela, sem as colunas do grupo
  if (!st.sala || !st.privada) st.privadaServidor = false;
  // ...a não ser que você clique no servidor: as colunas voltam e a chamada continua no meio (o nome da chamada embaixo volta para ela)
  document.documentElement.classList.toggle('em-privada', !!(st.sala && st.privada && !st.privadaServidor && !st.modoMsgs && !st.dm && !st.verSala));
  const vista = st.dm || st.verSala ? 'dm' : st.modoMsgs ? 'msgs' : st.sala ? 'sala' : 'inicio';
  $('msgs-vazio').classList.toggle('oculto', vista !== 'msgs');
  $('inicio').classList.toggle('oculto', vista !== 'inicio');
  $('sala').classList.toggle('oculto', vista !== 'sala');
  $('dm').classList.toggle('oculto', vista !== 'dm');
  mostrarChamada(!!st.sala);
  if (st.sala) {
    $('sala-nome').textContent = st.privada ? st.salaNome.replace(/^Chamada com /, '') : st.salaNome;
    $('sala-info').textContent = ''; // "só você" / "N pessoas" saiu (pedido do dono); na privada fica a duração
    if (st.privada && st.pares.size && !st.privInicio) st.privInicio = Date.now();
    tempoPrivada();
    // chamada privada: o nome da pessoa ("Chamada com…" não cabia e dizia o óbvio)
    const nomeCv = st.privada ? st.salaNome.replace(/^Chamada com /, '') : st.salaNome;
    const cs = $('cv-sala'), trocou = cs._nome !== undefined && cs._nome !== nomeCv;
    cs._nome = nomeCv;
    if (!cs._dica) {
      cs.classList.add('tem-dica');
      // passar o mouse: há quanto tempo está na chamada (sem relógio rodando)
      cs._dica = () => {
        if (!st.sala || !st.entrouEm) return null;
        const min = Math.floor((Date.now() - st.entrouEm) / 60000), en = eu.idioma === 'en';
        const t = min < 1 ? (en ? 'Just joined' : 'Agora mesmo') : min < 60 ? (en ? `${min} min in call` : `Na chamada há ${min} min`)
          : (en ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} in call` : `Na chamada há ${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`);
        return document.createTextNode(t);
      };
    }
    const txtCv = nomeCv + latenciaMedia();
    // trocou de sala: o nome antigo sobe e some enquanto o novo sobe por baixo, ao mesmo tempo (como um letreiro)
    if (trocou && !UI.semMovimento() && cs.offsetWidth) {
      const velho = cs.cloneNode(true), pai = cs.parentElement;
      velho.removeAttribute('id'); velho.setAttribute('aria-hidden', 'true');
      if (getComputedStyle(pai).position === 'static') pai.style.position = 'relative';
      Object.assign(velho.style, { position: 'absolute', left: cs.offsetLeft + 'px', top: cs.offsetTop + 'px', width: cs.offsetWidth + 'px', pointerEvents: 'none', margin: 0 });
      pai.append(velho);
      UI.animar(velho, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 300, easing: UI.SUAVE, fill: 'forwards' }).finished.catch(() => {}).then(() => velho.remove());
      cs.textContent = txtCv;
      UI.animar(cs, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: UI.SUAVE });
    } else if (cs.textContent !== txtCv) cs.textContent = txtCv; // reescrever igual a cada desenho fazia o nome "piscar"
    larguraPrimeiraPalavra($('cv-sala'), nomeCv);

    const bt = $('btn-tela');
    bt.replaceChildren(icone(transmitindo() ? 'telaParar' : 'tela'));
    bt.title = transmitindo() ? 'Parar a live' : 'Transmitir tela';
    bt.setAttribute('aria-label', bt.title);
    bt.classList.toggle('ao-vivo', transmitindo());
    renderBotaoCamera();
  } else { st.privInicio = 0; tempoPrivada(); renderInicio(); renderAgora(); }
  renderMembros();
  renderChamando();
  renderLive();
  renderConversas();
  renderTrilhos();
  if (st.vistaAtual !== vista) { st.vistaAtual = vista; entrarVista(vista); }
}

/** Troca entre o início e a sala: a nova chega deslizando e os cartões entram um atrás do outro. */
function entrarVista(vista) {
  const box = $(vista === 'msgs' ? 'msgs-vazio' : vista); // a vista das Mensagens sem conversa aberta é o #msgs-vazio
  if (!box) return;
  UI.animar(box, [{ opacity: 0, transform: `translateX(${vista === 'sala' ? 22 : -22}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: UI.SUAVE });
  [...box.querySelectorAll('.membro, .cartao-sala')].forEach((c, i) =>
    UI.animar(c, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 60 + i * 55, easing: UI.SUAVE, fill: 'backwards' }));
  if (vista === 'sala') UI.animar($('cartao-voz'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: UI.SUAVE });
}


function latenciaMedia() {
  const ms = [...st.pares.values()].map((p) => p.stats?.ms).filter((x) => x != null);
  const sinal = $('cv-sinal');
  if (!ms.length) { sinal.className = 'sinal'; return ''; }
  const m = Math.round(ms.reduce((a, b) => a + b, 0) / ms.length);
  const instavel = [...st.pares.values()].some((p) => p.instavel);
  sinal.className = 'sinal' + (m > 150 ? ' ruim' : m > 80 || instavel ? ' fraco' : '');
  return ` · ${m} ms`;
}

function pontoStatus(s) { return el('span', 'ponto-status s-' + (STATUS[s] ? s : 'disp')); }
function definirPonto(p, s) { const c = 'ponto-status s-' + (STATUS[s] ? s : 'disp'); if (p.className !== c) p.className = c; }

function renderEu() {
  preencherAvatar($('eu-avatar'), { id: eu.id, eu: true, nome: eu.nome, cor: eu.cor });
  $('eu-avatar').classList.add('avatar', 'p'); // (antes trocava a classe inteira e apagava redondo, sem cor e sem borda)
  definirPonto($('eu-ponto'), statusAtual());
  $('eu-nome').textContent = eu.nome || 'Sem nome';
  $('eu-nome').dataset.tam = tamanhoNome(eu.nome);
  pintarNome($('eu-nome'), { eu: true });
  $('eu-status').textContent = !conectado() || st.foraDesde ? 'sem conexão' : STATUS[statusAtual()]; // a sala já aparece na pílula da chamada
  $('eu-status').dataset.tag = minhaTag() ? '@' + minhaTag() : ''; // mouse em cima: o nome de usuário no lugar do status
  const bm = $('btn-mic');
  const micDesligado = st.mudo || (st.sala && !st.mic);
  const tecla = usandoTecla() && !micDesligado ? eu.ptt.nome : '';
  const chaveMic = `${!!micDesligado}${st.avisoMic && !st.mudo}${tecla}`;
  if (bm._chave !== chaveMic) {
    bm._chave = chaveMic;
    const ic = icone(micDesligado ? 'micOff' : 'mic');
    bm.replaceChildren(ic);
    if (bm._des != null && bm._des !== !!micDesligado) trocaDeEstado(ic, !!micDesligado);
    bm._des = !!micDesligado;
    if (st.avisoMic && !st.mudo) {
      const b = el('span', 'badge-alerta', '!');
      b.dataset.dica = 'Microfone sem som|Botão direito para testar'; b.dataset.dicaTipo = 'alerta';
      bm.append(b);
    }
    else if (tecla) bm.append(el('span', 'tecla-mini', tecla.length > 3 ? tecla.slice(0, 3) : tecla));
  }
  const titulo = st.sala && !st.mic ? 'Sem microfone (clique para tentar de novo)' : st.mudo ? 'Ligar microfone' : tecla ? `Apertar para falar: ${eu.ptt.nome}` : 'Silenciar microfone';
  bm.title = titulo + (st.sala && !st.mic ? '' : ' · Ctrl+Shift+M'); delete bm.dataset.dica; delete bm.dataset.dicaTipo;
  bm.setAttribute('aria-label', titulo);
  bm.setAttribute('aria-keyshortcuts', 'Control+Shift+M');
  bm.classList.toggle('desligado', !!micDesligado);
  const bf = $('btn-fone');
  if (bf._des !== !!st.surdo) {
    const ic = icone(st.surdo ? 'foneOff' : 'fone');
    bf.replaceChildren(ic);
    if (bf._des != null) trocaDeEstado(ic, !!st.surdo);
    bf._des = !!st.surdo;
  }
  bf.title = (st.surdo ? 'Ativar áudio' : 'Silenciar áudio') + ' · Ctrl+Shift+D';
  bf.setAttribute('aria-label', st.surdo ? 'Ativar áudio' : 'Silenciar áudio');
  bf.setAttribute('aria-keyshortcuts', 'Control+Shift+D');
  bf.classList.toggle('desligado', st.surdo);
}

/** Avisos no topo do palco: só quando algo precisa de atenção. */
function mostrarFaixas() {
  const box = $('faixas');
  const faixas = [];
  if (!conectado()) faixas.push(['erro', semConexao(), '']);
  else if (st.foraDesde) faixas.push(['erro', 'Sem sinal do grupo. Confira o Radmin VPN.', '']);
  // evento desta sala na próxima hora (ou que começou há pouco)
  const ev = st.sala && !st.privada && typeof eventoDaSala === 'function' ? eventoDaSala(st.sala) : null;
  if (ev) {
    const falta = Math.round((ev.ev.quando - Date.now()) / 60000);
    const vao = (ev.reac?.['§vou'] || []).length;
    faixas.push(['evento', ev.ev.titulo, (falta > 0 ? `começa em ${falta} min` : 'começou') + (vao ? ` · ${vao} ${vao === 1 ? 'vai' : 'vão'}` : '')]);
  }
  const chave = JSON.stringify(faixas.map((f) => f.slice(0, 3)));
  if (box._chave === chave) return;
  box._chave = chave;
  box.replaceChildren(...faixas.map(([tipo, titulo, txt, btnTxt, acao]) => {
    const f = el('div', 'faixa ' + tipo);
    f.append(el('b', '', titulo));
    if (txt) f.append(el('span', '', txt));
    if (btnTxt) { const b = el('button', 'btn', btnTxt); b.onclick = acao; f.append(b); }
    return f;
  }));
}

function renderInicio() {
  $('inicio-grupo').textContent = grupoAtual().nome;
  $('inicio-sub').textContent = conectado() ? contagemGrupo() : semConexao();
  $('btn-nova-sala').classList.toggle('oculto', !podeGerenciar());

  const box = $('inicio-salas');
  const salas = salasVisiveis();
  const chave = JSON.stringify(salas.map((s) => [s.id, s.nome, s.membros.map((m) => [m.id, nomeNoServidor(m.id, m.nome), corDoCargo(m.id), m.cor, m.eu ? eu.fotoId : m.fotoId, !!fotoDe(m), m.transmitindo])]));
  if (box._chave === chave) return; // sem mudança: não recria (senão a animação de entrada repete)
  box._chave = chave;
  box.replaceChildren();
  for (const s of salas) {
    const b = el('button', 'cartao-sala vidro');
    const t = el('div', 'titulo'); t.append(icone('altoFalante'), el('span', 'nome', s.nome));
    const vivo = s.membros.find((m) => m.transmitindo && !m.eu);
    if (s.membros.some((m) => m.transmitindo)) {
      const tv = el('span', 'tag-vivo', 'AO VIVO');
      if (vivo) { tv.classList.add('clicavel'); tv.onclick = (e) => { e.stopPropagation(); assistirLive(s.id, s.nome, vivo.id); }; previaAoPassar(tv, vivo.id); }
      t.append(tv);
    }
    b.append(t);
    if (s.membros.length) {
      const pilha = el('div', 'pilha');
      for (const m of s.membros.slice(0, 6)) pilha.append(avatar(m, 'p'));
      if (s.membros.length > 6) pilha.append(el('span', 'mais', '+' + (s.membros.length - 6)));
      pilha.title = s.membros.map((m) => m.nome).join(', ');
      b.append(pilha);
    } else b.append(el('div', 'estado', 'Livre'));
    b.onclick = () => entrarSala(s.id, s.nome);
    box.append(b);
  }
}

// ------------------------------------------------------------ agora no grupo (meio aberto, fora de sala)
/** Quem está ao vivo, mensagens novas e quem acabou de chegar. Bloco sem nada não aparece; sem nada em todos,
 *  o relógio grande (ou só o fundo, conforme Aparência). Desligado em Aparência: só as salas. */
function renderAgora() {
  const box = $('inicio-agora');
  const m = opcoesMeio();
  const salas = new Map(salasVisiveis().map((s) => [s.id, s]));
  const vivos = !m.vivo ? [] : [...st.presenca.values()].filter((p) => p.transmitindo && p.sala && !p.privada && salas.has(p.sala));
  const dms = !m.msgs ? [] : Object.entries(eu.dms).filter(([, d]) => d.nl > 0).sort((a, b) => b[1].ts - a[1].ts).slice(0, 5);
  const salasNovas = !m.msgs ? [] : [...(st.naoLidasSala || new Map())].filter(([id, n]) => n > 0 && salas.has(id.slice(2))).slice(0, 5);
  const agora = Date.now();
  const chegaram = !m.chegou ? [] : [...st.presenca.values()].filter((p) => p.chegou && agora - p.chegou < 30 * 60000 && p.status !== 'inv').sort((a, b) => b.chegou - a.chegou).slice(0, 5);
  const eventos = [];
  if (m.eventos) for (const c of convs.values()) for (const x of c.carregada ? c.msgs : []) if (x.ev && !x.apagada && x.ev.quando > agora - 30 * 60000 && x.ev.quando - agora < 86400000) eventos.push([c.id, x]);
  eventos.sort((a, b) => a[1].ev.quando - b[1].ev.quando).splice(4);
  const nada = !vivos.length && !dms.length && !salasNovas.length && !chegaram.length && !eventos.length;
  box.classList.toggle('oculto', nada);
  if (nada) { box._chave = ''; return; }
  const chave = JSON.stringify([vivos.map((p) => [p.id, p.nome, p.sala, p.fotoId]), dms.map(([id, d]) => [id, d.nl, d.previa, d.nome]),
    salasNovas, chegaram.map((p) => [p.id, p.nome, quando(p.chegou)]), eventos.map(([, m]) => [m.id, m.rts, m.ev.quando]), st.fotos.size]);
  if (box._chave === chave) return;
  box._chave = chave;
  const bloco = (titulo, itens) => { const b = el('div', 'bloco'); b.append(el('span', 'rotulo-secao', titulo), ...itens); return b; };
  const item = (av, nome, sub, dir, acao) => {
    const i = el('button', 'item-ag'); i.type = 'button';
    const txt = el('span', 'txt'); txt.append(el('b', '', nome), el('small', '', sub));
    i.append(av, txt);
    if (dir) i.append(dir);
    i.onclick = acao;
    return i;
  };
  const cont = (n) => el('span', 'naolidas', n > 99 ? '99+' : String(n));
  const partes = [];
  if (vivos.length) partes.push(bloco('Ao vivo', vivos.map((p) => {
    const s = salas.get(p.sala);
    const b = el('span', 'btn primario pequeno', 'Assistir');
    return item(avatar(p, 'p'), p.nome, `em ${s?.nome || p.salaNome}`, b, () => assistirLive(p.sala, s?.nome || p.salaNome, p.id));
  })));
  if (dms.length || salasNovas.length) partes.push(bloco('Não lidas', [
    ...dms.map(([id, d]) => item(avatar({ ...(st.presenca.get(id) || {}), id, nome: d.nome, cor: d.cor }, 'p'), d.nome, d.previa || '', cont(d.nl), () => abrirDm(id))),
    ...salasNovas.map(([id, n]) => {
      const s = salas.get(id.slice(2));
      const ic = el('span', 'icone-sala p'); ic.append(icone('altoFalante'));
      const ult = convs.get(id)?.msgs.at(-1);
      return item(ic, s.nome, ult ? `${ult.de === eu.id ? 'Você' : ult.nome}: ${ult.txt || (ult.anexo ? ult.anexo.original : '')}` : '', cont(n), () => abrirChatSala({ id: s.id, nome: s.nome }));
    }),
  ]));
  if (eventos.length) partes.push(bloco('Eventos', eventos.map(([cid, m]) => {
    const d = new Date(m.ev.quando);
    const data = el('span', 'data mini');
    data.append(el('b', '', d.toLocaleDateString(local(), { weekday: 'short' }).replace('.', '').toUpperCase()), el('span', '', String(d.getDate())));
    const vao = (m.reac?.['§vou'] || []).length;
    return item(data, m.ev.titulo, d.toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' }) + (vao ? ` · ${vao} ${vao === 1 ? 'vai' : 'vão'}` : ''), null,
      () => (cid.startsWith('p:') ? abrirDm(cid.slice(2)) : abrirChatSala({ id: cid.slice(2), nome: nomeSala(cid.slice(2)) })));
  })));
  if (chegaram.length) partes.push(bloco('Chegaram', chegaram.map((p) => item(avatar(p, 'p'), p.nome, quando(p.chegou), null, (e) => { e.stopPropagation(); abrirCartaoPerfil(p, e.currentTarget); }))));
  box.replaceChildren(...partes);
}

/** Lista de salas. Os itens são reaproveitados para as transições (salas viram "subtópicos") funcionarem. */
/** Mudo/surdo trocou: desligando, o risco se desenha por cima do ícone; ligando, o ícone volta com um pulinho. */
function trocaDeEstado(ic, desligou) {
  if (UI.semMovimento()) return;
  if (desligou) ic.classList.add('risca');
  else UI.animar(ic, [{ transform: 'scale(.6) rotate(-12deg)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: UI.MOLA });
}
function renderSalas() {
  const ul = $('lista-salas');
  ul.classList.toggle('dentro', !!st.sala && !st.privada);
  const vistas = new Set();
  let anterior = null;
  for (const s of salasVisiveis()) {
    vistas.add(s.id);
    let li = st.salaEls.get(s.id);
    if (!li) {
      li = el('div', 'sala-item');
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.onclick = () => entrarSala(li._sala.id, li._sala.nome);
      li.onkeydown = (e) => {
        if (e.target !== li) return; // Enter no botão da conversa (dentro da sala) não entra na voz junto
        if (e.key === 'Enter') entrarSala(li._sala.id, li._sala.nome);
        else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); const r = li.getBoundingClientRect(); menuSala({ x: r.left + 24, y: r.top + 28 }, li._sala); }
      };
      st.salaEls.set(s.id, li);
    }
    li._sala = s;
    li.dataset.sala = s.id;
    li.classList.toggle('atual', s.id === st.sala);
    li.classList.toggle('ocupada', s.membros.length > 0);
    const nl = st.naoLidasSala?.get('s:' + s.id) || 0, men = st.mencoesSala?.get('s:' + s.id) || 0;
    const sil = typeof silenciada === 'function' && silenciada('s:' + s.id);
    const chave = JSON.stringify([s.nome, nl, men, sil, st.verSala?.id === s.id, s.membros.map((m) => [m.id, m.nome, m.cor, m.eu ? eu.fotoId : m.fotoId, !!fotoDe(m), m.transmitindo, m.mudo, m.surdo, st.silenciados.has(m.id)])]);
    if (li._chave !== chave) {
      li._chave = chave;
      const cab = el('div', 'sala-cab');
      li._tempo = el('span', 'sala-tempo');
      cab.append(icone('altoFalante'), el('span', 'nome', s.nome), li._tempo);
      // no lugar do "vazia": abrir a conversa da sala sem entrar na voz
      const bc = el('button', 'chat-sala' + (nl && (!sil || men) ? ' tem' : '') + (sil ? ' sil' : '') + (st.verSala?.id === s.id ? ' aberta' : ''));
      bc.type = 'button'; bc.title = 'Conversa'; bc.setAttribute('aria-label', `Conversa do ${s.nome}`);
      bc.append(icone('balao'));
      { const c = contador('sala:' + s.id, nl, 'naolidas' + (men ? ' arroba' : ''), men ? '@' : undefined); if (c) bc.append(c); }
      bc.onclick = (e) => { e.stopPropagation(); abrirChatSala(s); };
      cab.append(bc);
      // quem saiu da sala desliza para fora da lista (o resto da lista sobe junto)
      const subAntes = li.querySelector(':scope > .sala-membros'), novos = new Set(s.membros.map((m) => m.id));
      const saindo = subAntes ? [...subAntes.children].filter((x) => x.dataset.id && !novos.has(x.dataset.id) && !x._saindo).map((x) => [x, [...subAntes.children].indexOf(x)]) : [];
      li.replaceChildren(cab);
      if (s.membros.length) {
        const sub = el('ul', 'sala-membros');
        for (const m of s.membros) {
          const i = el('li');
          i.dataset.id = m.id;
          if (li._ids && !li._ids.has(m.id)) i.classList.add('chegou-membro'); // só quem acabou de entrar desliza
          const av = avatar(m, 'mini');
          i.append(av, pintarNome(el('span', 'n' + (m.eu ? ' voce' : ''), nomeNoServidor(m.id, m.nome)), m, true));
          if (m.transmitindo) {
            const tv = el('span', 'tag-vivo', 'AO VIVO');
            if (!m.eu) { tv.classList.add('clicavel'); tv.onclick = (e) => { e.stopPropagation(); assistirLive(s.id, s.nome, m.id); }; }
            previaAoPassar(tv, m.eu ? eu.id : m.id);
            i.append(tv);
          }
          if (m.mudo) i.append(icone('micOff', 'mini off', 'Microfone desligado'));
          if (m.surdo) i.append(icone('foneOff', 'mini off', 'Não está ouvindo'));
          if (!m.eu && st.silenciados.has(m.id)) i.append(icone('somPcOff', 'mini silenciado-mim', 'Silenciado só para você'));
          sub.append(i);
        }
        li.append(sub);
      }
      if (saindo.length && !UI.semMovimento()) {
        let sub = li.querySelector(':scope > .sala-membros');
        if (!sub) { sub = el('ul', 'sala-membros'); li.append(sub); setTimeout(() => { if (!sub.children.length) sub.remove(); }, 380); }
        for (const [x, i] of saindo) { sub.insertBefore(x, sub.children[i] || null); UI.sair(x, -8); }
      }
      li._ids = new Set(s.membros.map((m) => m.id));
    }
    // início da chamada: o mais antigo entre quem está nela
    const inis = s.membros.map((m) => (m.eu ? st.chInicio : m.chInicio)).filter(Boolean);
    li._inicio = s.membros.length && inis.length ? Math.min(...inis) : 0;
    // mantém a ordem sem recriar
    if ((anterior ? anterior.nextSibling : ul.firstChild) !== li) ul.insertBefore(li, anterior ? anterior.nextSibling : ul.firstChild);
    anterior = li;
  }
  for (const [id, li] of st.salaEls) if (!vistas.has(id)) { li.remove(); st.salaEls.delete(id); }
  atualizarTempos();
}

/** Duração de cada chamada, na frente do nome da sala. O relógio de 1 s só existe com alguém em chamada. */
let relogioSalas = null;
function duracao(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
function atualizarTempos() {
  // janela escondida ou minimizada: o relógio para (volta sozinho quando ela aparece)
  if (document.hidden) { if (relogioSalas) { clearInterval(relogioSalas); relogioSalas = null; } return; }
  let algum = false;
  for (const li of st.salaEls.values()) {
    if (!li._tempo) continue;
    const t = li._inicio ? duracao(Date.now() - li._inicio) : '';
    if (li._tempo.textContent !== t) li._tempo.textContent = t;
    if (li._inicio) algum = true;
  }
  if (algum && !relogioSalas) relogioSalas = setInterval(atualizarTempos, 1000);
  else if (!algum && relogioSalas) { clearInterval(relogioSalas); relogioSalas = null; }
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizarTempos(); });

function renderPessoas() {
  const ul = $('lista-pessoas');
  renderPedidosAmizade();
  renderListaAmigos();
  // invisível não aparece na lista (a não ser que esteja numa sala com você)
  const pessoas = comigo(pessoasVisiveis().filter((p) => doServidor(p)));
  rolarNumero($('contagem-online'), pessoas.length);
  renderAvisoGrupo();
  renderAvisoRede();
  renderTocador();
  renderControle();
  const vazio = ul.querySelector('.vazio-lista');
  if (!pessoas.length) {
    for (const li of st.pessoaEls.values()) li.remove();
    st.pessoaEls.clear();
    // nos primeiros segundos os anúncios ainda estão chegando
    const txt = conectado() ? (performance.now() < 9000 ? 'Procurando…' : 'Ninguém online') : eu.conexao === 'ipv6' ? 'Sem IPv6 da internet' : eu.redeVirtual === 'tailscale' ? 'Conecte o Tailscale' : 'Conecte o Radmin VPN';
    if (vazio?.dataset.txt === txt) return;
    const li = el('li', 'vazio-lista');
    li.dataset.txt = txt;
    li.append(estadoVazio(conectado() ? 'pessoas' : 'rede', txt, 'pequeno'));
    if (vazio) vazio.replaceWith(li); else ul.append(li);
    return;
  }
  vazio?.remove();
  // a ordem vai mudar (alguém entrou, saiu ou trocou de status): guarda onde cada um estava, para deslizar até o lugar novo
  const domAntes = [...ul.children].map((x) => x.dataset.id).filter(Boolean).join(' ');
  const ondeEstava = domAntes !== pessoas.map((p) => p.id).join(' ') && !UI.semMovimento() && pessoas.length <= 60
    ? new Map([...st.pessoaEls].map(([id, li]) => [id, li.offsetTop])) : null;
  const vistos = new Set();
  let anterior = null;
  for (const p of pessoas) {
    vistos.add(p.id);
    let li = st.pessoaEls.get(p.id);
    if (!li) {
      li = el('li', 'pessoa');
      li.dataset.id = p.id;
      const wrap = el('span', 'av-wrap');
      li._av = avatar(p, 'p'); li._ponto = pontoStatus(p.status);
      wrap.append(li._av, li._ponto);
      const info = el('div', 'info');
      li._nome = el('div', 'nome'); li._onde = el('div', 'onde');
      info.append(li._nome, li._onde);
      li.append(wrap, info);
      li.onclick = (e) => { e.stopPropagation(); if (li.dataset.id === eu.id) abrirMeuPerfil(li); else abrirCartaoPerfil(st.presenca.get(li.dataset.id) || p, li); };
      // teclado: Tab chega na pessoa, Enter abre o perfil, a tecla de menu (ou Shift+F10) abre o botão direito
      li.tabIndex = 0; li.setAttribute('role', 'button');
      li.onkeydown = (e) => {
        if (e.target !== li) return;
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.onclick(e); }
        else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); const r = li.getBoundingClientRect(); menuPessoa({ x: r.left + 24, y: r.bottom }, li.dataset.id, li); }
      };
      st.pessoaEls.set(p.id, li);
      UI.animar(li, [{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: UI.SUAVE });
    }
    preencherAvatar(li._av, p);
    if (li._status && li._status !== p.status) UI.pulsar(); // mudou de status: a bolinha mexe uma vez
    li._status = p.status;
    definirPonto(li._ponto, p.status);
    li._nome.textContent = nomeNoServidor(p.id || eu.id, p.nome);
    pintarNome(li._nome, p, true);
    li.classList.toggle('voce', !!p.eu);
    li._onde.textContent = linhaPessoa(p);
    // placa de nome: o banner da pessoa atrás da linha (se ela ligou "Banner na lista")
    const pl = placaDe(p);
    if (li._pl !== pl) { li._pl = pl; li.classList.toggle('placa', !!pl); if (pl) li.style.setProperty('--placa', 'url("' + pl + '")'); else li.style.removeProperty('--placa'); congelarPlaca(li, pl); }
    li.classList.toggle('gif-solto', !!st.gifSolto && st.gifSolto === (p.id || eu.id));
    li._onde.classList.toggle('vivo', !!(p.transmitindo && p.sala && !p.privada));
    if ((anterior ? anterior.nextSibling : ul.firstChild) !== li) ul.insertBefore(li, anterior ? anterior.nextSibling : ul.firstChild);
    anterior = li;
  }
  for (const [id, li] of st.pessoaEls) if (!vistos.has(id)) { UI.sair(li); st.pessoaEls.delete(id); }
  if (ondeEstava) for (const [id, y0] of ondeEstava) {
    const li = st.pessoaEls.get(id), dy = li ? y0 - li.offsetTop : 0;
    if (li && Math.abs(dy) > 2) UI.animar(li, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 420, easing: UI.MOLA, composite: 'add' });
  }
}

/** Imagem animada atrás do nome: um quadro parado (canvas → PNG pequeno) para a lista não ficar animando sem parar. */
const placasParadas = new Map();
function congelarPlaca(li, pl) {
  const gif = !!pl && !/^data:image\/(jpeg|png)/.test(pl);
  li.classList.toggle('placa-gif', gif);
  li.style.removeProperty('--placa-parada');
  if (!gif) return;
  const pronta = (u) => { if (li._pl === pl && u) li.style.setProperty('--placa-parada', 'url("' + u + '")'); };
  if (placasParadas.has(pl)) return pronta(placasParadas.get(pl));
  const img = new Image();
  img.onload = () => {
    try {
      const k = Math.min(1, 480 / (img.naturalWidth || 1)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const u = c.toDataURL('image/png');
      if (placasParadas.size > 40) placasParadas.delete(placasParadas.keys().next().value);
      placasParadas.set(pl, u); pronta(u);
    } catch { pronta(null); }
  };
  img.src = pl;
}

/** Você também aparece na lista (em ordem alfabética com os outros). Para você, até invisível. */
function eu_comoPessoa() {
  return { id: eu.id, eu: true, nome: eu.nome || 'Sem nome', cor: eu.cor, fotoId: eu.fotoId, status: statusAtual(), bio: eu.bio,
    sala: st.sala, salaNome: st.salaNome, privada: st.privada, transmitindo: transmitindo() };
}
/** Você na lista de online (invisível, você aparece no offline, como os outros te veem). */
function comigo(lista) {
  if (!eu.nome || eu.status === 'inv') return lista;
  return [...lista, eu_comoPessoa()].sort((a, b) => a.nome.localeCompare(b.nome));
}

/** Quem aparece na lista de online: invisível só aparece se estiver na sala com você. */
function pessoasVisiveis() {
  return [...st.presenca.values()].filter((p) => p.status !== 'inv' || (st.sala && p.sala === st.sala)).sort((a, b) => a.nome.localeCompare(b.nome));
}
// chamada privada é assunto de quem está nela: para os outros, ela não aparece
function lugar(p) {
  if (!p.sala) return '';
  if (p.privada) return p.eu ? 'em chamada' : p.sala === st.sala ? 'em chamada com você' : '';
  // canal de outro servidor: o nome dele só aparece para quem está vendo aquele servidor
  if (((p.eu ? st.salaSrv : p.salaSrv) || 'geral') !== st.srv) return '';
  return (p.transmitindo ? 'ao vivo no ' : 'no ') + (p.salaNome || p.sala);
}
/** Linha embaixo do nome na lista: onde a pessoa está, ou a bio. O status fica na bolinha. */
function linhaPessoa(p) { return lugar(p) || linhaAtividade(p) || p.bio || ''; }
/** No cartão do perfil: o status por extenso e onde está. */
function ondeEsta(p) { return [STATUS[p.status] || 'Disponível', lugar(p)].filter(Boolean).join(' · '); }

/** Cartão de perfil ao clicar numa pessoa. */
function abrirCartaoPerfil(p, ancora, deNovo = false) {
  // offline: o perfil inteiro que ficou guardado (insígnias, coleção, banner...), não só nome e foto
  if (p.offline && !p.eu && eu.conhecidos[p.id]) p = { ...eu.conhecidos[p.id], ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) };
  const c = $('cartao-perfil');
  // de um perfil direto para outro (lista de online): o cartão desliza até a nova pessoa e o conteúdo troca com um pulinho
  const troca = !deNovo && !c.classList.contains('oculto') && c._pessoa && c._pessoa.id !== p.id && !UI.semMovimento() ? c.getBoundingClientRect() : null;
  c._pessoa = p; c._ancora = ancora;
  if (!deNovo && !p.eu && !p.offline) pedirAmigosEmComum(st.presenca.get(p.id));
  // refeito com o cartão aberto (música, jogo, ícones): o que estava escrito no "Conversar com…" fica
  const v0 = deNovo && c.querySelector('.perfil-conversar'), txt = v0?.value, foco = v0 && document.activeElement === v0, pos = v0?.selectionStart;
  const n0 = deNovo && c.querySelector('.perfil-nota'), notaFoco = n0 && document.activeElement === n0, notaPos = n0?.selectionStart;
  c.replaceChildren(montarCartao(p, true));
  const v1 = txt && c.querySelector('.perfil-conversar');
  if (v1) { v1.value = txt; if (foco) { v1.focus({ preventScroll: true }); v1.setSelectionRange(pos, pos); } }
  const n1 = notaFoco && c.querySelector('.perfil-nota');
  if (n1) { n1.focus({ preventScroll: true }); n1.setSelectionRange(notaPos, notaPos); }
  vigiarAtividadeDoCartao(c, p);
  gifDoPerfil(p.id);
  cancelarSumico(c);
  const estavaAberto = !c.classList.contains('oculto');
  c.classList.remove('oculto');
  // abrindo de verdade (não refeito): foto e linhas entram em sequência, uma vez
  if (!estavaAberto && !UI.semMovimento()) { c.classList.add('abrindo'); clearTimeout(c._tAbre); c._tAbre = setTimeout(() => c.classList.remove('abrindo'), 700); }
  if (troca) requestAnimationFrame(() => {
    const r = c.getBoundingClientRect(), dy = troca.top - r.top, dx = troca.left - r.left;
    if (Math.abs(dy) + Math.abs(dx) > 1) UI.animar(c, [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 380, easing: UI.MOLA });
    const desce = dy < 0 ? 1 : -1;
    c.querySelectorAll('.perfil-av, .perfil-balao').forEach((x, i) => UI.animar(x, [{ opacity: 0, scale: '.82' }, { opacity: 1, scale: '1' }], { duration: 360, delay: 40 + i * 50, easing: UI.MOLA, fill: 'backwards' }));
    c.querySelectorAll('.perfil-corpo > *').forEach((x, i) => UI.animar(x, [{ opacity: 0, transform: `translateY(${6 * desce}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.min(i, 4) * 25, easing: UI.SUAVE, fill: 'backwards' }));
  });
  const cartao = c.querySelector('.perfil-cartao'), ef = extrasDe(p).ef;
  if (ef && cartao) {
    if (!deNovo || !estavaAberto) tocarEfeitoPerfil(cartao, ef);
    else aparicoesSutis(cartao, ef); // cartão refeito (música, jogo): as aparições de leve continuam
    // passar o mouse no banner toca de novo (sem ficar em loop)
    cartao.querySelector('.perfil-banner')?.addEventListener('mouseenter', () => tocarEfeitoPerfil(cartao, ef));
  }
  if (deNovo && estavaAberto && c.style.top && !ancora?.isConnected) {
    // refeito com o cartão aberto e a lista já redesenhada (a âncora sumiu): fica onde está, só sem passar da janela
    c.style.top = Math.max(10, Math.min(parseFloat(c.style.top), window.innerHeight - c.offsetHeight - 10)) + 'px';
    return;
  }
  // aberto por um menu: a linha pode ter sido redesenhada nesse meio tempo (o cartão ia para o canto da tela)
  if (ancora && !ancora.isConnected) ancora = document.querySelector(`.sala-membros li[data-id="${CSS.escape(p.id)}"], .pessoa[data-id="${CSS.escape(p.id)}"]`) || ancora;
  const r = ancora.getBoundingClientRect();
  if (ancora.closest('.barra-srv, .ini-barra')) {
    // da barra de baixo: abre para cima, sem cobrir a barra
    c.style.top = Math.max(10, r.top - c.offsetHeight - 12) + 'px';
    c.style.left = Math.max(10, Math.min(window.innerWidth - c.offsetWidth - 10, r.left - 8)) + 'px';
    c.style.transformOrigin = 'left bottom';
    return;
  }
  c.style.transformOrigin = '';
  c.style.top = Math.min(window.innerHeight - c.offsetHeight - 10, Math.max(10, r.top - 20)) + 'px';
  const esquerda = r.left - c.offsetWidth - 12;
  c.style.left = (esquerda < 10 ? Math.min(window.innerWidth - c.offsetWidth - 10, r.right + 12) : esquerda) + 'px';
}
/** Com o cartão aberto, a música e o jogo seguem ao vivo: quando mudam (outra música, acabou, começou a jogar), o cartão se refaz. */
const assinaturaAtv = (p) => { const a = atividadeDe(p); return [a.jogo, a.musica, a.musArt, Math.round(a.musDur || 0), !!a.capaImg].join('|'); };
function vigiarAtividadeDoCartao(c, p) {
  clearInterval(c._vigia);
  c._assin = assinaturaAtv(p); c._ini = atividadeDe(p).musIni || 0;
  c._vigia = setInterval(() => {
    if (c.classList.contains('oculto') || !c.isConnected || c._pessoa !== p) { clearInterval(c._vigia); return; }
    // o início da música chega arredondado a cada anúncio: só conta um salto de verdade (voltou, pulou)
    const agora = assinaturaAtv(p), ini = atividadeDe(p).musIni || 0;
    if (agora !== c._assin || Math.abs(ini - c._ini) > 4000) abrirCartaoPerfil(p, c._ancora, true);
  }, 2000);
}
function abrirMeuPerfil(ancora) { abrirCartaoPerfil({ id: eu.id, eu: true, nome: eu.nome, cor: eu.cor }, ancora); }
function fecharCartaoPerfil() {
  const c = $('cartao-perfil');
  if (c.classList.contains('oculto')) return;
  gifDoPerfil(null); someAnimado(c);
  // fechou com o mouse em cima: a próxima abertura começa reta (o pointerleave não vem com o cartão escondido)
  setTimeout(() => { if (c.classList.contains('oculto')) { c.classList.remove('inclinando'); c.style.setProperty('--inc-x', '0deg'); c.style.setProperty('--inc-y', '0deg'); } }, 400);
}
/** Foto em GIF: com o perfil da pessoa aberto, as fotos dela mexem também na lista; fora disso, ficam paradas. */
function gifDoPerfil(id) {
  st.gifSolto = id || null;
  for (const [pid, li] of st.pessoaEls) li.classList.toggle('gif-solto', !!id && pid === id); // imagem atrás do nome
  for (const a of document.querySelectorAll('.avatar.gif-solto')) if (a.dataset.fala !== id) a.classList.remove('gif-solto');
  if (id) for (const a of document.querySelectorAll(`.avatar[data-fala="${CSS.escape(id)}"]`)) a.classList.add('gif-solto');
}
document.addEventListener('click', (e) => { if (!$('cartao-perfil').contains(e.target) && !e.target.closest?.('.menu-app')) fecharCartaoPerfil(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharCartaoPerfil(); });
// inclinação 3D do cartão de perfil com o mouse em cima (no máximo uns 5 graus; parado não gasta nada)
(() => {
  const c = $('cartao-perfil');
  let q = 0, mx = 0, my = 0;
  c.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || UI.semMovimento() || eu.calmo) return;
    mx = e.clientX; my = e.clientY;
    if (q) return;
    q = requestAnimationFrame(() => {
      q = 0;
      if (c.classList.contains('oculto')) return;
      const r = c.getBoundingClientRect(), px = (mx - r.left) / r.width - .5, py = (my - r.top) / r.height - .5;
      c.classList.add('inclinando');
      c.style.setProperty('--inc-x', (-py * 7).toFixed(2) + 'deg'); c.style.setProperty('--inc-y', (px * 9).toFixed(2) + 'deg');
    });
  }, { passive: true });
  c.addEventListener('pointerleave', () => { cancelAnimationFrame(q); q = 0; c.classList.remove('inclinando'); c.style.setProperty('--inc-x', '0deg'); c.style.setProperty('--inc-y', '0deg'); });
})();

/** Efeito do perfil: umas poucas partículas em CSS (só transform e opacidade) que passam uma vez e somem. */
// Efeito do perfil: passa uma vez (ao abrir e com o mouse no banner). Cada partícula é um <i> que anda (transform)
// e um ::before que balança ou gira por conta própria; tudo some sozinho em 3,6 s.
const FX_PERFIL = {
  // quantas, onde nascem (x, y em %), tamanho, duração, atraso
  brilhos: { n: 16, y: [4, 70], s: [.5, 1.35], t: [1.3, 2.1], d: [0, 1.4], cores: ['#ffffff', '#fff3b0', '#ffd76a', '#cfeaff'] },
  bolhas: { n: 15, y: [0, 0], s: [.45, 1.7], t: [2, 2.6], d: [0, .8], cores: ['#bfe8ff', '#d9f7ff', '#c8d8ff'] },
  folhas: { n: 13, y: [0, 0], s: [.7, 1.3], t: [2.2, 2.8], d: [0, .7], cores: ['#9be07a', '#5fbf3a', '#3a9a1c', '#c8e86a'] },
  neve: { n: 26, y: [0, 0], s: [.35, 1.4], t: [2, 2.4], d: [0, .7], cores: ['#ffffff'] },
  fogo: { n: 18, y: [0, 0], s: [.4, 1.2], t: [1.3, 2.1], d: [.1, 1.3], cores: ['#ffd76a', '#ffb347', '#ff7a00', '#ff5a2a'] },
};
function tocarEfeitoPerfil(card, ef, sutil = false) {
  const cfg = FX_PERFIL[ef];
  if (!cfg || eu.calmo || card.querySelector('.perfil-fx') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fx = el('div', 'perfil-fx ' + ef + (sutil ? ' sutil' : '')), alea = (a, b) => a + Math.random() * (b - a), um = (l) => l[Math.floor(Math.random() * l.length)];
  // cada vez sai diferente: vento (para que lado caem ou sobem), quantidade, ritmo, lado mais cheio e, nos brilhos, faixa e altura
  const vento = alea(-1, 1), n = sutil ? Math.round(alea(1, ef === 'neve' ? 4 : 2.6)) : Math.round(cfg.n * alea(.75, 1.2)), ritmo = alea(.85, 1.2), atraso = sutil ? alea(.2, .6) : alea(.7, 1.35);
  const torto = alea(.7, 1.45), espelha = Math.random() < .5;
  const lado = (x) => { const t = Math.pow(x / 100, torto); return (espelha ? 1 - t : t) * 100; };
  const [y0, y1] = ef === 'brilhos' ? (() => { const a = alea(0, 32); return [a, a + alea(34, 66)]; })() : cfg.y;
  for (let i = 0; i < n; i++) {
    const s = el('i'), sz = alea(...cfg.s);
    // espalha pela largura em faixas (sem amontoar) e dá profundidade: as menores são mais lentas e mais apagadas
    const x = sutil ? alea(6, 94) : lado((i + alea(.1, .9)) * 100 / n);
    const v = Math.round(vento * (ef === 'fogo' ? 18 : 30) + alea(-14, 14));
    s.style.cssText = `--x:${x.toFixed(1)}%;--y:${alea(y0, y1).toFixed(1)}%;--d:${(alea(...cfg.d) * atraso).toFixed(2)}s;--t:${(alea(...cfg.t) * ritmo * (ef === 'neve' ? 1.25 - sz * .25 : 1)).toFixed(2)}s;--s:${sz.toFixed(2)};--r:${Math.round(alea(-200, 200))}deg;--v:${v}px;--c:${um(cfg.cores)};--o:${(ef === 'neve' ? .45 + sz * .4 : 1).toFixed(2)};--b:${alea(.7, 1.4).toFixed(2)}s`;
    fx.append(s);
  }
  if (ef === 'brilhos' && !sutil) { fx.style.setProperty('--faixa-ang', Math.round(alea(-28, -8) * (Math.random() < .5 ? 1 : -1)) + 'deg'); if (Math.random() < .5) fx.classList.add('volta'); }
  if (ef === 'fogo' && !sutil) fx.prepend(fogoDeVerdade(vento));
  card.append(fx);
  setTimeout(() => fx.remove(), 3700);
  if (!sutil) aparicoesSutis(card, ef);
}
/** Depois da animação de abrir, enquanto o cartão fica aberto: de vez em quando um ou dois (um brilho, uma bolha, uma
 *  folha, um floco, uma fagulha), bem de leve. Um relógio por cartão, que para quando o cartão fecha ou é refeito. */
function aparicoesSutis(card, ef) {
  if (card._sutil) return;
  card._sutil = true;
  const vez = () => {
    if (!card.isConnected || card.closest('.oculto, dialog:not([open])')) { card._sutil = false; return; }
    if (!document.hidden && card.getClientRects().length) tocarEfeitoPerfil(card, ef, true);
    setTimeout(vez, 4500 + Math.random() * 5500);
  };
  setTimeout(vez, 5200 + Math.random() * 3000);
}
/** Fogo de verdade, num canvas: centenas de pontos de luz que somam (do branco no pé ao vermelho na ponta), sobem
 *  tremulando com o vento e encolhem ao esfriar. Mais altos perto de dois picos; 3,5 s, depois para (nada fica rodando). */
function fogoDeVerdade(vento) {
  const cv = el('canvas', 'fogo-cv'), ctx = cv.getContext('2d');
  const alea = (a, b) => a + Math.random() * (b - a);
  // do mais quente ao mais frio; cada cor vira uma bola de luz pronta (desenhar imagem é bem mais leve que gradiente)
  const cores = [[255, 250, 230], [255, 232, 150], [255, 196, 70], [255, 150, 40], [242, 100, 26], [205, 56, 16], [120, 30, 10]];
  const bolas = cores.map(([r, g, b]) => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const x = s.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(.4, `rgba(${r},${g},${b},.5)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return s;
  });
  const pico = alea(.25, .75), pico2 = pico + (Math.random() < .5 ? -1 : 1) * alea(.2, .32), larg = alea(.2, .3);
  const altura = (x) => Math.max(Math.exp(-(((x - pico) / larg) ** 2)), .65 * Math.exp(-(((x - pico2) / (larg * .8)) ** 2)));
  const ps = [];
  let W = 0, H = 0, ini = 0, ultimo = 0, sobra = 0;
  const quanto = (t) => (t < .35 ? t / .35 : t < 2.5 ? 1 : Math.max(0, (3.3 - t) / .8)); // acende, queima, apaga
  const quadro = (agora) => {
    if (!cv.isConnected) return;
    if (!W) {
      W = Math.max(40, Math.round(cv.clientWidth / 2)); H = Math.max(30, Math.round(cv.clientHeight / 2)); // meia resolução: mais leve e mais macio
      cv.width = W; cv.height = H; ini = ultimo = agora;
    }
    const t = (agora - ini) / 1000, dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora;
    const env = quanto(t);
    // nascem no pé, mais onde a chama é alta
    sobra += dt * env * (W / 150) * 210;
    for (; sobra >= 1; sobra--) {
      let x, a, tent = 0;
      do { x = Math.random(); a = altura(x); } while (Math.random() > .3 + .7 * a && ++tent < 6);
      const vida = alea(.42, .8) * (.65 + .65 * a);
      ps.push({ x: x * W, y: H + alea(0, H * .06), vx: vento * H * .25 + alea(-.12, .12) * H, vy: -H * alea(.95, 1.35) * (.75 + .45 * a), r: H * alea(.11, .2) * (.7 + .5 * a), vida, idade: 0, fase: alea(0, 6.3) });
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    // brasa embaixo
    if (env > 0) {
      const g = ctx.createLinearGradient(0, H, 0, H * .72);
      g.addColorStop(0, `rgba(255,150,40,${.5 * env})`); g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g; ctx.fillRect(0, H * .72, W, H * .28);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.idade += dt;
      const k = p.idade / p.vida;
      if (k >= 1) { ps.splice(i, 1); continue; }
      // sobe tremulando: o ar quente balança de um lado para o outro e o vento leva
      p.vx += Math.sin(t * 9 + p.fase + p.y * .05) * H * 1.6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - .4 * dt;
      const cor = bolas[Math.min(bolas.length - 1, Math.floor(k * bolas.length * .95))];
      const r = p.r * (1 - k * .6) * (k < .12 ? .45 + k / .12 * .55 : 1);
      ctx.globalAlpha = Math.pow(1 - k, 1.3) * .5;
      ctx.drawImage(cor, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    if (t < 3.9 && (ps.length || env > 0)) requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
  return cv;
}
function montarCartao(p, comAcoes) {
  const card = el('div', 'perfil-cartao');
  const banner = el('div', 'perfil-banner');
  if (semCorDe(p) && !gradsDe(p).gp) banner.classList.add('sem-cor'); // (o gradiente do perfil vale mesmo sem cor)
  else banner.style.background = gradsDe(p).gp ? gradCss(gradsDe(p).gp, 160) : `linear-gradient(160deg, ${p.cor}, color-mix(in srgb, ${p.cor} 55%, #000))`;
  const img = bannerDe(p);
  if (img) { banner.classList.remove('sem-cor'); banner.style.background = `center / cover no-repeat url("${img}")`; banner.classList.add('com-imagem'); }
  const corpo = el('div', 'perfil-corpo');
  // insígnias ao lado do apelido; a @tag fica embaixo
  const ln = el('div', 'linha-nome'); ln.append(pintarNome(el('b', '', p.nome || 'Sem nome'), p));
  const ins = insigniasDe(p);
  if (ins) ln.append(ins);
  corpo.append(ln);
  const tag = tagDe(p.eu ? eu.id : p.id), pron = (p.eu ? eu.pronomes : p.pr) || '';
  if (tag || pron) {
    const t = el('span', 'tag-usuario');
    if (tag) t.append(el('span', '', '@' + tag));
    if (pron) t.append(el('span', 'pronomes', pron));
    corpo.append(t);
  }
  // o status fica só no ícone da foto (como na lista de online); embaixo do nome, só onde a pessoa está
  const s = p.eu ? statusAtual() : p.status;
  const ponto = el(comAcoes && p.eu ? 'button' : 'span', 'ponto-status s-' + (p.offline ? 'off' : STATUS[s] ? s : 'disp'));
  ponto.dataset.dica = p.offline ? 'Offline' : STATUS[s] || 'Disponível';
  if (comAcoes && p.eu) { ponto.type = 'button'; ponto.setAttribute('aria-label', 'Mudar status'); ponto.onclick = (e) => { e.stopPropagation(); menuStatus(ponto); }; }
  const ondeTxt = p.offline ? offlineDesde(p.visto) : p.eu ? '' : lugar(p);
  if (ondeTxt) corpo.append(el('span', 'sub', ondeTxt));
  const bio = p.eu ? eu.bio : p.bio;
  // sobre mim: texto maior, com formatação, links e emojis (sempre montado com textContent)
  const sobre = (p.eu ? eu.sobre : p.sm) || '';
  if (sobre.trim()) {
    const s = el('div', 'perfil-sobre');
    s.append(el('span', 'perfil-rotulo', 'Sobre mim'), textoComLinks(sobre.trim(), p.eu ? eu.id : p.id));
    corpo.append(s);
  }
  const atv = blocoAtividade(p);
  if (atv) corpo.append(atv);
  // servidores em comum e cargos no servidor aberto
  if (!p.eu) {
    const ac = linhaAmigosEmComum(p);
    if (ac) corpo.append(ac);
    const comum = eu.servidores.filter((e) => (p.srvs || []).includes(e.id));
    if (comum.length) { const c = el('span', 'perfil-comum', comum.length === 1 ? '1 servidor em comum' : comum.length + ' servidores em comum'); c.dataset.dica = comum.map((e) => e.nome).join(', '); corpo.append(c); }
  }
  const cgs = st.srv !== 'geral' ? cargosDe(p.eu ? eu.id : p.id) : [];
  if (cgs.length) {
    const l = el('div', 'perfil-cargos');
    for (const c of cgs) { const ch = el('span', 'perfil-cargo'), pt = el('i'); pt.style.background = c.cor || 'var(--texto2)'; ch.append(pt, el('span', '', c.nome)); l.append(ch); }
    corpo.append(l);
  }
  // só quando a chave da pessoa mudou: aviso e Confiar
  const nova = !p.eu && chaveMudou(p.id);
  if (nova) {
    const ch = el('div', 'perfil-chave mudou');
    const rot = el('span', 'chave-rot', 'Chave mudou'); rot.dataset.dica = 'Pode ser outro PC usando esse nome. Confira com a pessoa.';
    const b = el('button', 'btn pequeno', 'Confiar'); b.type = 'button'; b.dataset.dica = 'Aceitar a chave nova';
    b.onclick = (e) => { e.stopPropagation(); confiarNovaChave(p.id); fecharCartaoPerfil(); render(); };
    ch.append(rot, b);
    corpo.append(ch);
  }
  // o seu cartão: só "Editar perfil" (o status muda clicando nele, logo abaixo do nome)
  if (comAcoes && p.eu) {
    const ed = el('button', 'perfil-editar'); ed.type = 'button';
    ed.append(icone('lapis'), el('span', '', 'Editar perfil'));
    ed.onclick = () => { fecharCartaoPerfil(); abrirConfig('perfil'); };
    corpo.append(ed);
  }
  // nota: só você vê (fica no seu PC, não vai para ninguém)
  if (comAcoes && !p.eu && p.id) {
    const n = el('input', 'perfil-nota'); n.maxLength = 200; n.value = eu.notas?.[p.id] || '';
    n.placeholder = 'Nota'; n.setAttribute('aria-label', 'Nota'); n.dataset.dica = 'Só você vê';
    n.oninput = () => { const v = n.value.slice(0, 200); if (v.trim()) (eu.notas ||= {})[p.id] = v; else delete eu.notas?.[p.id]; salvarEmBreve(); };
    n.onkeydown = (e) => { if (e.key === 'Enter') n.blur(); };
    corpo.append(n);
  }
  if (comAcoes && !p.eu && !p.offline) {
    const acoes = el('div', 'perfil-acoes');
    acoes.append(...botoesAmizade(p));
    if (acoes.children.length) corpo.append(acoes);
    // escrever direto do cartão: Enter abre a conversa já com a mensagem
    const campo = el('input', 'perfil-conversar'); campo.maxLength = 2000;
    campo.placeholder = 'Conversar com ' + (tag ? '@' + tag : p.nome || '');
    campo.setAttribute('aria-label', campo.placeholder);
    campo.onkeydown = async (e) => {
      if (e.key !== 'Enter' || !campo.value.trim()) return;
      const t = campo.value; campo.value = '';
      fecharCartaoPerfil();
      await abrirDm(p.id);
      enviarMsg('p:' + p.id, t);
    };
    corpo.append(campo);
  }
  // foto com o status no canto e a bio num balão ao lado
  const topo = el('div', 'perfil-topo'), av = el('div', 'perfil-av');
  av.append(avatar(p, 'gg'), ponto);
  topo.append(av);
  if (bio) { const b = el('div', 'perfil-balao'); b.append(el('span', '', bio)); b.dataset.dica = bio.length > 60 ? bio : ''; topo.append(b); }
  card.append(banner, topo, corpo);
  if (!p.eu) banner.append(iconesCartao(p));
  // cores do perfil no cartão inteiro (o degradê que a pessoa escolheu)
  const gp = gradsDe(p).gp;
  if (gp) {
    const luz = gp.reduce((s, c) => s + luzDe(hexRgb(c)), 0) / gp.length;
    card.classList.add('com-tema', luz < .55 ? 'tema-escuro' : 'tema-claro');
    const neutro = luz < .55 ? '#1d2027' : '#f1f3f6';
    card.style.setProperty('--tema-cartao', 'linear-gradient(in oklch 180deg, ' + gp.map((c) => `color-mix(in oklch, ${c} 62%, ${neutro})`).join(', ') + ')');
    if (!img) banner.style.background = 'transparent';
  }
  return card;
}

function membrosDaSala() {
  if (!st.sala) return [];
  const lista = [{ id: eu.id, nome: eu.nome, cor: eu.cor, eu: true }];
  const ids = new Set();
  for (const p of st.presenca.values()) if (p.sala === st.sala) { lista.push(p); ids.add(p.id); }
  for (const par of st.pares.values()) if (!ids.has(par.id)) lista.push({ id: par.id, nome: par.nome, cor: corValida(par.cor) });
  return lista;
}

/** Pílulas: na chamada do servidor, o grupo de pílulas pode ser arrastado; a posição fica guardada (em %). */
function ligarArrastoPilulas(box) {
  if (box._arrasto) return;
  box._arrasto = true;
  let ini = null;
  box.addEventListener('pointerdown', (e) => {
    if (!box.classList.contains('pilulas') || e.button !== 0 || e.target.closest('.avatar, input, button')) return;
    const area = box.parentElement.getBoundingClientRect(), r = box.getBoundingClientRect();
    ini = { x: e.clientX, y: e.clientY, l: r.left - area.left, t: r.top - area.top, area };
    box.setPointerCapture(e.pointerId); box.classList.add('arrastando');
  });
  box.addEventListener('pointermove', (e) => {
    if (!ini) return;
    const { area } = ini, r = box.getBoundingClientRect();
    const l = Math.min(area.width - r.width, Math.max(0, ini.l + e.clientX - ini.x)), t = Math.min(area.height - r.height, Math.max(0, ini.t + e.clientY - ini.y));
    box.style.left = l + 'px'; box.style.top = t + 'px';
  });
  const soltar = () => {
    if (!ini) return;
    const { area } = ini, r = box.getBoundingClientRect();
    eu.layoutSala.pilulas = { x: (r.left - area.left) / Math.max(1, area.width - r.width), y: (r.top - area.top) / Math.max(1, area.height - r.height) };
    ini = null; box.classList.remove('arrastando'); salvarEmBreve(); posicionarPilulas(box);
  };
  box.addEventListener('pointerup', soltar); box.addEventListener('pointercancel', soltar); box.addEventListener('lostpointercapture', soltar);
}
function posicionarPilulas(box) {
  if (!box.classList.contains('pilulas')) { box.style.left = box.style.top = ''; return; }
  const p = eu.layoutSala.pilulas || { x: 0, y: 0 };
  box.style.left = `calc((100% - ${box.offsetWidth}px) * ${Math.min(1, Math.max(0, p.x))})`;
  box.style.top = `calc((100% - ${box.offsetHeight}px) * ${Math.min(1, Math.max(0, p.y))})`;
}
addEventListener('resize', () => { const b = $('membros'); if (b?.classList.contains('pilulas')) posicionarPilulas(b); });

function renderMembros() {
  const box = $('membros');
  // chamada do servidor: pílulas; chamada privada: cartões de sempre
  box.classList.toggle('pilulas', !!st.sala && !st.privada);
  ligarArrastoPilulas(box);
  const lista = membrosDaSala();
  const vistos = new Set();
  for (const m of lista) {
    vistos.add(m.id);
    let c = st.membros.get(m.id);
    if (!c) {
      c = el('div', 'membro vidro');
      c.dataset.id = m.id;
      c._avatar = avatar(m, 'g');
      c._ponto = pontoStatus('disp');
      const wrap = el('span', 'av-wrap'); wrap.append(c._avatar, c._ponto);
      const info = el('div', 'info');
      c._nome = el('div', 'nome');
      c._det = el('div', 'det');
      c._icones = el('span', 'icones-membro');
      const linha = el('div', 'linha-nome');
      linha.append(c._nome, c._icones);
      info.append(linha, c._det);
      if (!m.eu) {
        const vol = el('input');
        vol.type = 'range'; vol.min = 0; vol.max = 200; vol.value = st.volumes[m.id] ?? 100;
        vol.title = 'Volume desta pessoa';
        const vv = el('span', 'vol-val', `${vol.value}%`);
        vol.oninput = () => {
          vv.textContent = `${vol.value}%`;
          st.volumes[m.id] = +vol.value;
          guardarVolume(m.id, +vol.value);
          for (const a of $('audios').children) if (a.dataset.par === m.id) aplicarVolumePar(a);
        };
        const vl = el('div', 'vol-linha'); vl.append(vol, vv);
        info.append(vl);
      }
      const eq = el('div', 'eq'); eq.append(el('i'), el('i'), el('i'));
      c.append(wrap, info, eq);
      c._avatar.onclick = (e) => { e.stopPropagation(); if (m.eu) abrirMeuPerfil(c); else abrirCartaoPerfil(st.presenca.get(m.id) || m, c); };
      box.append(c);
      st.membros.set(m.id, c);
      // alguém chegou com você já na sala: aparece com um quique e um anel verde
      if (!m.eu && Date.now() - st.entrouEm > 2500) {
        UI.animar(c, [{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 460, easing: UI.MOLA });
        UI.animar(c._avatar, [{ boxShadow: '0 0 0 0 var(--verde)' }, { boxShadow: '0 0 0 12px transparent' }], { duration: 750, easing: 'ease-out' });
        som('chegou');
        if (!ocupado() && !st.privada) aviso(`${m.nome} entrou`);
      }
    }
    preencherAvatar(c._avatar, m);
    definirPonto(c._ponto, m.eu ? statusAtual() : st.presenca.get(m.id)?.status);
    // texto igual não é reescrito: mesmo igual, trocar o texto refaz o layout (isso rodava a cada segundo na chamada)
    // o nome como a pessoa personalizou (e o apelido no servidor), igual às listas
    const nm = st.privada ? m.nome : nomeNoServidor(m.id, m.nome);
    if (c._nome.textContent !== nm) c._nome.textContent = nm;
    pintarNome(c._nome, m.eu ? { eu: true } : m, !st.privada);
    let det = '', alerta = false, ping = '', dicaMs = '';
    const pres = st.presenca.get(m.id);
    const par = st.pares.get(m.id);
    const mudo = m.eu ? st.mudo || !st.mic : !!(par?.remoto.mudo || pres?.mudo);
    const surdo = m.eu ? st.surdo : !!(par?.remoto.surdo || pres?.surdo);
    const silMim = !m.eu && st.silenciados.has(m.id);
    const chaveIcones = `${mudo}${surdo}${silMim}`;
    if (c._chaveIcones !== chaveIcones) {
      c._chaveIcones = chaveIcones;
      c._icones.replaceChildren();
      if (mudo) c._icones.append(icone('micOff', 'mini off', 'Microfone desligado'));
      if (surdo) c._icones.append(icone('foneOff', 'mini off', 'Não está ouvindo'));
      if (silMim) c._icones.append(icone('somPcOff', 'mini silenciado-mim', 'Silenciado só para você'));
    }
    if (m.eu) { det = st.avisoMic ? 'microfone sem som' : 'você'; alerta = st.avisoMic; }
    else {
      const est = par?.pc.connectionState;
      if (!par || est === 'new' || est === 'connecting') det = 'conectando…';
      else if (est !== 'connected') { det = 'reconectando…'; alerta = true; }
      else if (par.vozParada) { det = 'não chega som'; alerta = true; }
      else if (par.stats?.rota) { const ms = par.stats.ms; ping = ms == null ? '' : ms > 150 ? 'ruim' : ms > 80 || par.instavel ? 'medio' : 'bom'; if (ping) { const ps = par.pings?.length ? par.pings : [ms]; dicaMs = `${par.congestionado ? 'Congestionado' : ping === 'bom' ? 'Estável' : ping === 'ruim' ? 'Ruim' : par.instavel ? 'Oscilando' : 'Alto'}|${Math.min(...ps)}–${Math.max(...ps)} ms${par.stats.rota === 'relay' ? ' · via relay' : ' · conexão direta'}${par.congestionado ? ` · normal: ${par.pingBase} ms` : ''}`; } det = `${ms ?? '–'} ms${par.stats.rota === 'relay' ? ' · via relay' : ''}`; }
      else det = 'conectado';
      if (par?.remoto.transmitindo) det += ' · ao vivo';
    }
    if (c._det.textContent !== det) c._det.textContent = det;
    c._det.classList.toggle('relay', alerta);
    // Ping: só o número muda de cor (verde, amarelo se alto ou oscilando, vermelho acima de 150 ms)
    if (c._det.dataset.ping !== ping) c._det.dataset.ping = ping;
    if ((c._det.dataset.dica || '') !== dicaMs) { if (dicaMs) c._det.dataset.dica = dicaMs; else delete c._det.dataset.dica; }
  }
  requestAnimationFrame(() => posicionarPilulas(box)); // fora das pílulas, limpa a posição arrastada (chamada privada)
  for (const [id, c] of st.membros) {
    if (vistos.has(id)) continue;
    st.membros.delete(id);
    if (c._falando) for (const a of document.querySelectorAll(`.avatar.falando[data-fala="${CSS.escape(id)}"]`)) a.classList.remove('falando');
    if (st.sala && id !== eu.id && Date.now() - st.entrouEm > 2500) {
      som('saiu');
      UI.animar(c, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 200, easing: 'ease-in' }).finished.then(() => c.remove());
    } else c.remove();
  }
}

/** Barra da sua live, embaixo da prévia: muda tudo sem parar a transmissão. */
let barraLive = null;
function renderLive() {
  const b = barraLive ||= $('live-ctrl');
  const ativa = !!st.tela || !!st.nativo?.compartilhando;
  // vai para dentro da sua prévia (aparece com o mouse); sem prévia, volta para o lugar de sempre
  // a sua prévia pela chave (o tocador da sala também é uma tela sem dono e roubava a barra e o AO VIVO)
  const minha = ativa && (st.midia.get('n:eu') || st.midia.get('t:eu'));
  for (const t of $('telas').querySelectorAll(':scope > .tela > .vivo-canto')) if (t.parentElement !== minha) t.remove();
  if (minha) {
    if (b.parentElement !== minha) minha.append(b);
    // os botões da tela (destacar, tela cheia...) entram no fim da barra: antes ficavam um por cima do outro
    const tc = minha.querySelector(':scope > .tela-ctrl');
    if (tc) b.append(tc);
    if (!minha.querySelector(':scope > .vivo-canto')) minha.append(el('span', 'tag-vivo vivo-canto', 'AO VIVO'));
  } else {
    b.querySelector(':scope > .tela-ctrl')?.remove();
    if (b.parentElement !== $('divisor-telas').parentElement) $('divisor-telas').after(b);
  }
  if (b.classList.contains('oculto') === ativa) {
    b.classList.toggle('oculto', !ativa);
    if (ativa) UI.animar(b, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: UI.SUAVE });
  }
  if (!ativa) return;
  const n = numerosLive();
  const li = $('live-info');
  if (li._n !== n.assistindo) { li._n = n.assistindo; li.replaceChildren(icone('olho'), el('span', '', String(n.assistindo))); }
  const qn = (QUALIDADES[eu.qualidade] || QUALIDADES['1080']).nome, fn = `${eu.fps} qps`;
  if ($('btn-live-qual').textContent !== qn) $('btn-live-qual').textContent = qn;
  if ($('btn-live-fps').textContent !== fn) $('btn-live-fps').textContent = fn;
  const bs = $('btn-live-som');
  const chave = String(!!st.somPc);
  if (bs._chave !== chave) { bs._chave = chave; bs.replaceChildren(icone(st.somPc ? 'somPc' : 'somPcOff')); }
  bs.classList.toggle('ligada', !!st.somPc);
  const qual = st.nativo && st.fonteSel?.tipo === 'janela' ? 'Som da janela' : 'Som da tela';
  bs.dataset.dica = `${qual}: ${st.somPc ? 'ligado' : 'desligado'}`; bs.setAttribute('aria-label', qual);
}

function dicaLive() {
  const box = document.createDocumentFragment();
  const n = numerosLive();
  box.append(el('b', '', n.quem?.length ? 'Assistindo' : 'Ninguém assistindo'));
  if (n.quem?.length) { const q = el('div', 'quem-live'); for (const p of n.quem) q.append(el('span', '', p.nome || '?')); box.append(q); }
  const t = el('div', 'tab-live');
  const lin = (k, v) => t.append(el('span', '', k), el('span', '', v));
  if (n.assistindo) lin('Upload', fmt(n.upload) + ' Mbps');
  for (const [k, v] of n.detalhes) lin(k, v);
  box.append(t);
  return box;
}

/** Ao passar o mouse nas barrinhas: ping de cada pessoa, a média e a rota. */
function dicaPing() {
  const box = document.createDocumentFragment();
  const pares = [...st.pares.values()].filter((p) => p.stats?.ms != null);
  const relay = pares.some((p) => p.stats.rota === 'relay');
  const media = pares.length ? Math.round(pares.reduce((a, p) => a + p.stats.ms, 0) / pares.length) : null;
  box.append(el('b', '', media != null ? `Ping ${media} ms · ${relay ? 'relay' : 'direta'}` : 'Voz conectada'));
  for (const p of pares) { const l = el('div', 'lin'); l.append(el('span', '', p.nome), el('span', '', `${p.stats.ms} ms${p.instavel ? ` · instável (${Math.min(...p.pings)}–${Math.max(...p.pings)})` : ''}${p.stats.rota === 'relay' ? ' · relay' : ''}${p.stats.caminho ? ' · ' + p.stats.caminho : ''}`)); box.append(l); }
  if (!pares.length) box.append(st.pares.size ? 'Medindo…' : 'Só você na sala.');
  return box;
}

function renderRotulos() {
  for (const box of st.midia.values()) {
    if (box._visor) { const v = box._visor; const t = (box._par ? box._par.nome : 'Você') + (v.w ? ` · ${v.w}×${v.h} · ${v.fps} qps · ${fmt(v.mbps)} Mbps` : v.erro ? ' · ' + v.erro : ' · conectando…'); if (box._rotulo.textContent !== t) box._rotulo.textContent = t; continue; }
    box._previa?.(); // cartão de live: a prévia mais nova de quem transmite
    if (!box._rotulo || !box._par) continue;
    if (box.classList.contains('tela-convite')) continue; // o rótulo do cartão é só o nome
    const r = box._par.stats?.receb;
    let t = box._par.nome;
    if (r) t += ` · ${r.w || '–'}×${r.h || '–'} · ${r.fps ?? '–'} qps · ${fmt(r.mbps)} Mbps · ${r.codec || ''}`;
    if (box._rotulo.textContent !== t) box._rotulo.textContent = t; // igual ao anterior: não refaz o texto
  }
}

// ------------------------------------------------------------ chamada privada
function chamar(p) {
  if (!p.porta) return;
  const sala = 'p-' + crypto.randomUUID().slice(0, 8);
  entrarSala(sala, 'Chamada com ' + p.nome, true);
  if (st.sala !== sala) return; // sem conexão ou sem nome: não entrou (o "chamando" ficava preso e todo convite era "ocupado")
  st.chamando = { id: p.id, ip: p.ip, porta: p.porta, sala, nome: p.nome, inicio: Date.now() };
  st.chamadaCom = p.id;
  garantirDm(p.id);
  enviarDireto(p.ip, p.porta, { tipo: 'convite', salaConvite: sala });
  render();
  // toque de espera enquanto ninguém atende
  clearInterval(st.toqueSaida);
  const tocarEspera = () => { if (st.chamando?.sala === sala && st.sala === sala && st.pares.size === 0) som('chamando'); else clearInterval(st.toqueSaida); };
  setTimeout(tocarEspera, 700);
  st.toqueSaida = setInterval(tocarEspera, 3000);
  setTimeout(() => {
    if (st.chamando && st.chamando.sala === sala && st.sala === sala && st.pares.size === 0) {
      enviarDireto(p.ip, p.porta, { tipo: 'convite-cancela' });
      fimChamando('não atendeu', 'nao-atendida');
    }
  }, 30000);
}

function receberConvite(m, ip) {
  const sala = texto(m.salaConvite, 64);
  if (!sala.startsWith('p-')) return;
  const nome = st.presenca.get(m.de)?.nome || texto(m.nome, 32) || 'Alguém';
  const porta = Number(m.porta) | 0;
  // os dois ligaram um para o outro ao mesmo tempo: um só lado atende (o de id maior entra na chamada do outro)
  if (st.chamando?.id === m.de) {
    if (eu.id > m.de) { st.chamando = null; clearInterval(st.toqueSaida); enviarDireto(ip, porta, { tipo: 'convite-resp', aceito: true }); entrarSala(sala, 'Chamada com ' + nome, true); st.chamadaCom = m.de; garantirDm(m.de); }
    return;
  }
  // já numa chamada (ou ligando para alguém), ou no status Ocupado: responde "ocupado" sem tocar nada
  if (st.convite || st.privada || st.chamando || ocupado()) { enviarDireto(ip, porta, { tipo: 'convite-resp', aceito: false, ocupado: true }); return; }
  st.convite = { de: m.de, ip, porta, sala, nome };
  registrar('info', 'chamada recebida');
  const pes = st.presenca.get(m.de) || { id: m.de, nome };
  $('convite-titulo').textContent = nome;
  $('convite-foto').replaceChildren(avatar(pes, 'gg'));
  correrBarra($('convite-barra'), 30000);
  $('dlg-convite').showModal();
  // com o app à vista, só a janela; senão, também o aviso no canto (sem roubar a tela do jogo)
  if (!janelaAtiva()) avisoCanto({ pessoa: pes, titulo: 'Chamada', texto: 'Chamada privada', chamada: true });
  const conv = st.convite;
  setTimeout(() => { if (st.convite === conv && $('dlg-convite').open) $('dlg-convite').close('nao-silencioso'); }, 32000);
  som('chamada');
  clearInterval(st.toque);
  st.toque = setInterval(() => { if (st.convite) som('chamada'); else clearInterval(st.toque); }, 2200);
}

function receberRespostaConvite(m) {
  if (!st.chamando || st.chamando.id !== m.de) return;
  if (m.aceito) { st.chamando = null; render(); return; }
  fimChamando(m.ocupado ? 'está ocupado' : 'recusou', 'nao-atendida');
}
/** Não deu certo: o motivo fica 2 s na tela "chamando" e a chamada acaba. */
function fimChamando(motivo, tipo) {
  const c = st.chamando;
  if (!c || c.fim) return;
  c.fim = `${c.nome} ${motivo}`;
  clearInterval(st.toqueSaida);
  registrarChamadaAvulsa(c.id, tipo);
  renderChamando();
  setTimeout(() => { if (st.chamando === c) sairSala(); }, 2000);
}
/** Barra que esvazia no tempo que falta (recomeça do ponto certo se for redesenhada). */
function correrBarra(b, ms, inicio = Date.now()) {
  b.classList.remove('corre'); void b.offsetWidth;
  b.style.setProperty('--dur', ms + 'ms');
  b.style.animationDelay = -(Date.now() - inicio) + 'ms';
  b.classList.add('corre');
}
/** Na chamada privada, o lugar do "2 pessoas" mostra há quanto tempo vocês estão conversando. O relógio só existe durante ela. */
let relogioPriv = null;
function tempoPrivada() {
  const ativo = !!(st.sala && st.privada && st.privInicio);
  if (ativo) $('sala-info').textContent = duracao(Date.now() - st.privInicio);
  else if (st.sala && st.privada) $('sala-info').textContent = ''; // chamando: o "só você" não diz nada
  if (ativo && !relogioPriv) relogioPriv = setInterval(tempoPrivada, 1000);
  else if (!ativo && relogioPriv) { clearInterval(relogioPriv); relogioPriv = null; }
}

/** Tela de quem liga, até a outra pessoa atender. */
function renderChamando() {
  const c = st.chamando, box = $('chamando');
  const ativo = !!(c && st.privada && st.sala === c.sala && !st.pares.size);
  box.classList.toggle('oculto', !ativo);
  if (!ativo) { box._c = null; return; }
  if (box._c !== c) {
    box._c = c;
    // as duas fotos, com ondas indo de você até a outra pessoa
    const ondas = el('span', 'ch-ondas'); ondas.append(el('i'), el('i'), el('i'));
    $('chamando-foto').replaceChildren(avatar({ id: eu.id, eu: true, nome: eu.nome, cor: eu.cor }, 'gg'), ondas, avatar(st.presenca.get(c.id) || { id: c.id, nome: c.nome }, 'gg'));
    $('chamando-nome').textContent = c.nome;
    correrBarra($('chamando-barra'), 30000, c.inicio);
    const b = $('btn-chamando-cancelar');
    b.replaceChildren(icone('telefone'), 'Cancelar');
    b.onclick = () => sairSala(); // sairSala avisa a outra pessoa
  }
  $('chamando-estado').textContent = c.fim || 'Chamando…';
  $('chamando-estado').classList.toggle('ruim', !!c.fim);
  $('btn-chamando-cancelar').classList.toggle('oculto', !!c.fim);
}

// ------------------------------------------------------------ diálogos e botões
function grupoSegmentos(box, opcoes, atual, aoEscolher) {
  box.replaceChildren();
  for (const [valor, rotulo] of opcoes) {
    const b = el('button', 'segmento' + (valor === atual ? ' sel' : ''), rotulo);
    b.type = 'button';
    b.onclick = () => aoEscolher(valor);
    box.append(b);
  }
}

function renderOpcoesTela() {
  grupoSegmentos($('grp-qualidade'), Object.entries(QUALIDADES).map(([k, q]) => [k, q.nome]), eu.qualidade,
    (k) => { eu.qualidade = k; salvarPerfil(); aplicarCapturaPrevia(); });
  grupoSegmentos($('grp-fps'), OPCOES_FPS.map((f) => [f, String(f)]), eu.fps,
    (f) => { eu.fps = f; salvarPerfil(); aplicarCapturaPrevia(); });

  const p = alvo();
  const n = Math.max(1, membrosDaSala().length - 1);
  const total = p.mbps * n;
  const e = $('estimativa');
  e.replaceChildren();
  e.append(`Upload: ~${total} Mbps (${p.mbps} Mbps × ${n} pessoa${n > 1 ? 's' : ''}).`);
  if (total > LIMITE_RADMIN * 0.9) e.append(el('span', 'ruim', ' Passa do limite do Radmin (100 Mbps).'));
}

// mostra na prévia a resolução e os quadros que estão chegando de verdade
let quadrosPrevia = 0;
let relogioPrevia = null; // só existe com a prévia aberta (antes rodava desde que o app abria)
function contarQuadrosPrevia() {
  quadrosPrevia++;
  $('previa').requestVideoFrameCallback(contarQuadrosPrevia);
  relogioPrevia ||= setInterval(() => {
    const info = $('previa-info');
    const v = st.previa?.getVideoTracks()[0];
    if (!v) { quadrosPrevia = 0; clearInterval(relogioPrevia); relogioPrevia = null; return; } // (a prévia nativa é atualizada no tique)
    const s = v.getSettings();
    info.textContent = `${s.width}×${s.height} · ${quadrosPrevia} qps`;
    quadrosPrevia = 0;
  }, 1000);
}

/** Na barra, o nome da sala mostra só a primeira palavra (com …); o resto anda ao passar o mouse. */
function larguraPrimeiraPalavra(alvo, nome) {
  const palavra = String(nome).split(/\s+/)[0];
  if (!alvo.closest('#barra-srv') || palavra === nome) { alvo.style.maxWidth = ''; return; }
  const c = (larguraPrimeiraPalavra.c ||= document.createElement('canvas').getContext('2d'));
  c.font = getComputedStyle(alvo).font;
  alvo.style.maxWidth = Math.ceil(c.measureText(palavra + ' …').width) + 'px';
}
/** Apelido comprido na barra: quebra em duas linhas e a letra diminui (m: médio, p: pequeno). */
const tamanhoNome = (nome = '') => (nome.length > 26 ? 'p' : nome.length > 20 ? 'm' : '');

/** Mostra/esconde a chamada na pílula do microfone. Na barra, ao sair os botões somem um a um e a pílula encolhe; ao entrar, cresce. */
function mostrarChamada(sim) {
  const cv = $('cartao-voz'), pil = cv.closest('.pil-eu');
  const visivel = !cv.classList.contains('oculto');
  if (sim === visivel && !cv._saindo) return;
  // overflow só durante a animação (fora dela o < do balão fica para fora da pílula)
  const encolher = (antes) => { const w1 = pil.offsetWidth; if (antes === w1) return; pil.style.overflow = 'hidden'; UI.animar(pil, [{ width: antes + 'px' }, { width: w1 + 'px' }], { duration: 300, easing: UI.SUAVE }).finished.catch(() => {}).then(() => { pil.style.overflow = ''; }); };
  // a saída usa fill: forwards; voltar no meio dela deixava os botões presos invisíveis
  const soltar = () => [...cv.children].forEach((k) => k.getAnimations().forEach((a) => a.cancel()));
  if (!pil || UI.semMovimento() || !pil.offsetWidth) { cv._saindo = false; soltar(); cv.classList.toggle('oculto', !sim); return; }
  if (sim) { cv._saindo = false; soltar(); const w0 = pil.offsetWidth; cv.classList.remove('oculto'); encolher(w0); return; }
  if (cv._saindo) return;
  cv._saindo = true;
  const itens = [...cv.children];
  Promise.all(itens.map((k, i) => UI.animar(k, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 160, delay: (itens.length - 1 - i) * 35, easing: 'ease-in', fill: 'forwards' }).finished)).catch(() => {}).then(() => {
    if (!cv._saindo) return; // entrou de novo no meio da animação
    cv._saindo = false;
    const w0 = pil.offsetWidth;
    cv.classList.add('oculto');
    itens.forEach((k) => k.getAnimations().forEach((a) => a.cancel()));
    encolher(w0);
  });
}

/** Clique no nome da chamada (pílula embaixo): volta para ela, de onde estiver (início, mensagens, outra conversa, servidor). */
function irParaChamada() {
  if (!st.sala) return;
  st.privadaServidor = false;
  if (st.modoMsgs) st.modoMsgs = false;
  st.dm = null; st.verSala = null;
  // chamada de outro servidor: volta para o servidor dela
  if (chamadaEmOutroServidor()) { trocarServidor(servidorDaChamada()); renderDocaServidor(); return; }
  if (noInicio) entrarNoServidor();
  render(); renderDocaServidor();
}
