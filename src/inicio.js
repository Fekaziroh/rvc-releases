'use strict';
// Tela inicial: o app abre aqui. Clicar no servidor entra nele; fechar para a bandeja e voltar
// continua onde estava; volta ao início pela casinha ou abrindo o app de novo.
// Só a Doca por enquanto (o Menu cruzado e os outros estilos estão na pasta guardado).
// Nada anima sozinho (custo zero parado); só passa o mouse e cresce.

Object.assign(ICONES, {
  lupa: '<circle class="d" cx="11" cy="11" r="7"/><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  casa: '<path class="d" d="M4.5 10.2 12 4l7.5 6.2V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19Z"/><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-9"/><path d="M10 20.5v-4.5a2 2 0 0 1 4 0v4.5"/>',
  casaAberta: '<path class="d" d="M4.5 10.2 12 4l7.5 6.2V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19Z"/><path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v9a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-9"/><path d="M10 20.5v-5.2l4-1.3v6.5"/>',
  envelopeAberto: '<path class="d" d="M3 10.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8.5L12 4Z"/><path d="M3 10.5V19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8.5L12 4Z"/><path d="m3.5 11 8.5 6 8.5-6"/>',
  play: '<path class="d" d="M8 5.5v13l10.5-6.5Z"/><path d="M8 5.5v13l10.5-6.5Z"/>',
});

let noInicio = true;
let iniOnlineVistos = new Set(); // quem já estava no cartão Online (os novos entram animados)

/** Troca entre o início e o servidor, com um som de vidro (subindo ou descendo). */
function mostrarInicio(sim, animar = true) {
  const mudou = noInicio !== sim;
  noInicio = sim;
  if (!sim && mudou && janelaAtiva()) setTimeout(() => { const id = convVisivel(); if (id) marcarVistas(id); }, 0); // a conversa volta à vista
  renderDocaServidor(); // a barra é uma só: só a casinha/servidor marcado muda
  const tela = $('tela-inicio'), raiz = document.documentElement;
  if (sim) {
    // aparece antes de medir: escondida ela não tem tamanho, e a grade ficava com as linhas de antes (ou sem limite
    // nenhum, e o cartão arrastado para baixo descia a tela sem parar)
    tela.getAnimations().forEach((a) => a.cancel()); // a saída de uma troca rápida ficava presa com a tela invisível
    tela.classList.remove('oculto'); tela.scrollTop = 0;
    const antes = INI_COLS + 'x' + iniLinhas; medirIni();
    if (antes !== INI_COLS + 'x' + iniLinhas) forcarInicio(); else renderInicioTela(); // só refaz se algo mudou (refazer tudo travava a volta)
  }
  if (!mudou || !animar || UI.semMovimento() || !tela.isConnected) {
    tela.classList.toggle('oculto', !sim); raiz.classList.toggle('no-inicio', sim); document.querySelector('.app').inert = sim;
    return;
  }
  som(sim ? 'fechar' : 'abrir');
  const cols = ['coluna-salas', 'palco', 'coluna-online'].map((id) => $(id)).filter(Boolean);
  const suave = 'cubic-bezier(.2,.8,.2,1)';
  if (!sim) {
    // ---- início -> servidor
    raiz.classList.remove('no-inicio'); document.querySelector('.app').inert = false;
    const saida = [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.03)' }];
    tela.classList.add('saindo');
    UI.animar(tela, saida, { duration: 170, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => { tela.classList.remove('saindo'); if (!noInicio) { tela.classList.add('oculto'); tela.getAnimations().forEach((a) => a.cancel()); } });
    cols.forEach((c, i) => UI.animar(c, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 140 + 45 * i, easing: suave, fill: 'backwards' }));
  } else {
    // ---- servidor -> início
    tela.classList.remove('oculto');
    const fim = () => { if (noInicio) { raiz.classList.add('no-inicio'); document.querySelector('.app').inert = true; } cols.forEach((c) => c.getAnimations().forEach((a) => a.cancel())); };
    cols.forEach((c, i) => UI.animar(c, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px)' }], { duration: 220, delay: 20 * i, easing: 'ease-in', fill: 'forwards' }));
    // as colunas já sumiram: o servidor vai para trás logo, sem esperar a tela do início terminar de entrar
    setTimeout(() => { if (noInicio) { raiz.classList.add('no-inicio'); document.querySelector('.app').inert = true; } }, 280);
    UI.animar(tela, [{ opacity: 0, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 200, easing: suave, fill: 'backwards' })
      .finished.then(fim);
    ondaEntrada(tela.querySelectorAll('.ini-grade > .cart'), 220);
    setTimeout(fim, 560);
  }
}
/** Entra no servidor (a tela de sempre) e, se pedido, já faz algo lá dentro. */
function entrarNoServidor(depois) {
  st.modoMsgs = false;
  mostrarInicio(false); renderDocaServidor();
  depois?.();
}
// ------------------------------------------------------------ tela das mensagens
// Só as conversas (lista à esquerda, a conversa no meio), separadas do servidor.
async function abrirMensagens(id) {
  const vindoDoServidor = !noInicio && !st.modoMsgs;
  st.modoMsgs = true;
  // do início: a conversa já carregada antes de a tela entrar (carregar no meio da animação dava solavancos)
  const alvo = id || st.dm; // sem conversa escolhida: a tela inicial das mensagens
  if (alvo) await abrirDm(alvo); else { st.verSala = null; render(); }
  if (noInicio) mostrarInicio(false);
  renderDocaServidor();
  if (vindoDoServidor) trocarPagina();
}
function sairMensagens() { st.modoMsgs = false; st.dm = null; st.verSala = null; render(); renderDocaServidor(); trocarPagina(); }
/** Servidor <-> mensagens: as colunas entram de novo, uma depois da outra. */
/** dir: 1 ou -1 ao trocar de servidor (as colunas chegam deslizando do lado do servidor escolhido na barra). */
function trocarPagina(dir = 0) {
  ['coluna-salas', 'palco', 'coluna-online'].map((x) => $(x)).filter((c) => c?.offsetParent && !(st.modoMsgs && c.id === 'coluna-online')).forEach((c, i) =>
    UI.animar(c, dir
      ? [{ opacity: 0, transform: `translateX(${34 * dir}px) scale(.985)`, filter: 'blur(5px)' }, { opacity: 1, filter: 'blur(0)', offset: .65 }, { opacity: 1, transform: 'none', filter: 'none' }]
      : [{ opacity: 0, transform: 'translateY(12px) scale(.99)' }, { opacity: 1, transform: 'none' }],
    { duration: dir ? 440 : 340, delay: (dir ? 35 : 50) * (dir < 0 ? 2 - i : i), easing: UI.SUAVE, fill: 'backwards' }));
}
/** Entrada em onda: os itens chegam um depois do outro (de cima para baixo, da esquerda para a direita). */
function ondaEntrada(itens, atraso = 0, passo = 40, leve = false) {
  if (UI.semMovimento()) return;
  if (leve) { [...itens].filter((x) => x.offsetParent).slice(0, 16).forEach((x, i) => UI.animar(x, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: atraso + i * passo, easing: UI.SUAVE, fill: 'backwards' })); return; }
  const lista = [...itens].filter((x) => x.offsetParent).map((x) => [x, x.getBoundingClientRect()]).sort((a, b) => (a[1].top - b[1].top) || (a[1].left - b[1].left));
  const topo = lista[0]?.[1].top || 0;
  lista.slice(0, 24).forEach(([x, r], i) => UI.animar(x, [{ opacity: 0, transform: 'translateY(18px) scale(.95)' }, { opacity: 1, transform: 'none' }],
    { duration: 520, delay: atraso + Math.min(i, 12) * passo + Math.min(240, (r.top - topo) * .15), easing: UI.MOLA, fill: 'backwards' }));
}


// ------------------------------------------------------------ dados (os mesmos da tela do servidor)
function dadosInicio() {
  const pessoas = pessoasVisiveis();
  const salas = salasVisiveis().filter((s) => s.membros.length);
  const vivos = pessoas.filter((p) => p.transmitindo && p.sala && !p.privada);
  const conversas = dmsRecentes().slice(0, 5); // as mesmas do cartão (fixadas primeiro)
  const naoLidas = Object.values(eu.dms).reduce((n, d) => n + (d.nl || 0), 0);
  return { pessoas, salas, vivos, conversas, naoLidas, nome: grupoAtual().nome };
}
function fotoServidor(cls, id = st.srv) {
  const box = el('div', 'grupo-foto ' + cls);
  const v = st.srv; st.srv = id; const g = grupoAtual(); st.srv = v;
  preencherFotoGrupo(box, g.nome, g.foto);
  return box;
}
const meuNome = () => pintarNome(el('b', 'nome', eu.nome || 'Sem nome'), { eu: true });
const meuAvatar = (cls = 'g') => avatar({ id: eu.id, eu: true, nome: eu.nome, cor: eu.cor }, cls);
function saudacao() {
  const h = new Date().getHours();
  return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}
function linhaData() {
  const d = new Date().toLocaleDateString(local(), { weekday: 'long', day: 'numeric', month: 'long' });
  return climaAgora && eu.clima?.ligado ? `${d} · ${grau(climaAgora.temp)}` : d;
}
const resumoServidor = (d) => {
  const n = d.pessoas.length;
  const partes = [n ? `${n} online` : 'ninguém online'];
  if (d.vivos.length) partes.push(`${d.vivos[0].nome} ao vivo`);
  return partes.join(' · ');
};
function maisServidores(cls) {
  const b = el('button', cls); b.type = 'button'; b.append(icone('mais'));
  b.dataset.dica = 'Criar ou entrar num servidor'; b.setAttribute('aria-label', 'Criar ou entrar num servidor');
  b.onclick = () => { const r = b.getBoundingClientRect(); menuMaisServidores({ x: r.left, y: r.top - 8 }); };
  return b;
}
// O + aparece com o mouse nos servidores ou nele (a parte entre as barras). Fica pelo menos 600 ms à vista e some
// 600 ms depois de o mouse sair: passar rápido pela foto e pelo + não abre e fecha a pílula.
{
  let tSumir = 0, desde = 0;
  const alvo = (n) => n?.closest?.('#barra-srv .doca-item.srv, #barra-srv .ic.mais');
  document.addEventListener('pointerover', (e) => {
    if (!alvo(e.target)) return;
    clearTimeout(tSumir);
    const b = $('barra-srv');
    if (b && !b.classList.contains('mostra-mais')) { b.classList.add('mostra-mais'); desde = Date.now(); }
  });
  document.addEventListener('pointerout', (e) => {
    if (!alvo(e.target) || alvo(e.relatedTarget)) return;
    clearTimeout(tSumir);
    tSumir = setTimeout(() => $('barra-srv')?.classList.toggle('mostra-mais', false), Math.max(600, 1200 - (Date.now() - desde)));
  });
}
/** Os servidores da barra (até 3). Clique abre; botão direito, o menu dele; segurar, a lista de todos. O + só cabe com menos de 3. */
function botoesServidores(cls, marcar, clsMais) {
  // numa chamada a barra fica só com os servidores fixados (botão direito no servidor: Fixar na barra)
  const ids = st.sala ? eu.srvsFixos.filter((id) => id === 'geral' || srvExtra(id)) : servidoresDaBarra(), bts = [];
  for (const id of ids) {
    const b = el('button', cls + (marcar && id === st.srv ? ' sel' : '')); b.type = 'button'; b.dataset.srv = id;
    // (o servidor da chamada fica na barra como os outros: antes sumia e só voltava com o mouse em cima)
    b.append(fotoServidor('doca-foto', id));
    const v = st.srv; st.srv = id;
    const nome = grupoAtual().nome, on = [...st.presenca.values()].filter((p) => (p.status !== 'inv' || p.sala) && doServidor(p)).length;
    st.srv = v;
    b.dataset.dica = nome + '|' + (on ? `${on} online` : 'Ninguém online');
    b.setAttribute('aria-label', nome);
    marcasServidor(b, marcar && id === st.srv ? 0 : on, id); // o aberto já mostra o online no topo
    // segurar parado: a lista de todos; arrastar para o lado: muda a ordem na barra
    let tSegurar = 0, segurou = false, x0 = 0, arrastando = false;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      segurou = false; arrastando = false; x0 = e.clientX;
      srvSegurando = true;
      tSegurar = setTimeout(() => { if (!b.isConnected) return; segurou = true; const r = b.getBoundingClientRect(); menuListaServidores({ x: r.left, y: r.top - 8 }); }, 450);
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!b.hasPointerCapture(e.pointerId) || segurou) return;
      const dx = e.clientX - x0;
      if (!arrastando && Math.abs(dx) < 8) return;
      if (!arrastando) { arrastando = true; clearTimeout(tSegurar); b.classList.add('arrastando-srv'); som('pegar'); }
      b.style.translate = dx + 'px 0';
      const vizinho = [...b.parentNode.querySelectorAll('[data-srv]')].find((o) => o !== b && Math.abs(o.getBoundingClientRect().left + o.offsetWidth / 2 - e.clientX) < o.offsetWidth / 2);
      if (vizinho) {
        const ordem = servidoresDaBarra(), i = ordem.indexOf(id), j = ordem.indexOf(vizinho.dataset.srv);
        ordem.splice(i, 1); ordem.splice(j, 0, id); eu.barraSrvs = ordem;
        const r0 = vizinho.getBoundingClientRect().left;
        if (j > i) vizinho.after(b); else vizinho.before(b);
        UI.animar(vizinho, [{ translate: (r0 - vizinho.getBoundingClientRect().left) + 'px 0' }, { translate: '0 0' }], { duration: 220, easing: UI.SUAVE });
        x0 = e.clientX; b.style.translate = '';
        som('soltar'); salvarEmBreve();
      }
    });
    const soltar = () => { clearTimeout(tSegurar); srvSegurando = false; if (arrastando) { b.classList.remove('arrastando-srv'); b.style.translate = ''; segurou = true; setTimeout(() => { segurou = false; }, 0); } };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, soltar);
    b.onclick = (e) => {
      if (segurou) { e.preventDefault(); return; }
      // na chamada privada: o servidor aparece com as colunas, e a chamada segue no meio
      const privada = st.sala && st.privada && !st.privadaServidor;
      if (st.sala && st.privada) st.privadaServidor = true;
      if (id === st.srv && st.modoMsgs) sairMensagens();
      else if (id === st.srv && !noInicio) { if (privada) { render(); renderDocaServidor(); } }
      else if (id === st.srv) { entrarNoServidor(); render(); }
      else trocarServidor(id);
    };
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); menuServidor({ x: e.clientX, y: e.clientY }, id); });
    bts.push(b);
  }
  return ids.length < BARRA_MAX ? [...bts, maisServidores(clsMais)] : bts;
}
// ------------------------------------------------------------ grade de balões
// Cada um monta o seu início: arrasta os cartões para qualquer lugar, puxa o canto para mudar o tamanho,
// botão direito no fundo põe ou tira. Fica salvo em eu.inicio. Nada anima parado.
const INI_ALT = 110, INI_GAP = 16;
/** Colunas e linhas que cabem na janela: telas maiores ganham mais lugar (12 colunas no mínimo, ~100 px cada; antes a
 *  grade parava em 1336 px de largura). As linhas vão até a barra de baixo (antes dava para soltar um cartão fora da tela). */
let INI_COLS = 12, iniLinhas = 5;
function medirIni() {
  const t = $('tela-inicio');
  let W = t?.clientWidth || 0, H = t?.clientHeight || 0;
  // escondida ela não tem tamanho: usa a janela (a tela do início ocupa tudo abaixo da barra de título)
  if (W < 300 || H < 200) { W = innerWidth; H = innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--barra')) || 0); }
  if (W < 300 || H < 200) return;
  INI_COLS = Math.max(12, Math.min(24, Math.floor((W - 96 + INI_GAP) / (96 + INI_GAP))));
  iniLinhas = Math.max(3, Math.floor((H - 16 - 24 - 74 + INI_GAP) / (INI_ALT + INI_GAP))); // topo 16 px, pé 24 px, barra de baixo 74 px: a grade cabe sem rolar
}
addEventListener('resize', () => {
  clearTimeout(medirIni.t);
  medirIni.t = setTimeout(() => {
    if (!noInicio || iniMexendo) return; // fora do início: mede de novo quando voltar
    const antes = INI_COLS + 'x' + iniLinhas; medirIni();
    if (antes !== INI_COLS + 'x' + iniLinhas) forcarInicio();
  }, 250);
});
const CARTOES_INI = {
  oi: { nome: 'Saudação', w: 7, h: 1, min: [3, 1] },
  vivo: { nome: 'Ao vivo', w: 5, h: 2, min: [4, 2] },
  salas: { nome: 'Salas com gente', w: 4, h: 2, min: [3, 1] },
  online: { nome: 'Online', w: 3, h: 2, min: [2, 1] },
  conversas: { nome: 'Conversas', w: 4, h: 2, min: [3, 1] },
};
const INI_PADRAO = () => [{ id: 'oi', x: 0, y: 0 }, { id: 'vivo', x: 0, y: 1 }, { id: 'salas', x: 5, y: 1 }, { id: 'online', x: 9, y: 1 }];
let iniMexendo = false; // arrastando ou mudando tamanho: não redesenha no meio
function cfgInicio() {
  const v = eu.inicio;
  // um cartão que esta versão não conhece (veio de uma mais nova) sai sozinho, sem apagar o resto da arrumação
  if (v && Array.isArray(v.cards)) v.cards = v.cards.filter((c) => c && CARTOES_INI[c.id] && Number.isInteger(c.x) && Number.isInteger(c.y));
  if (v && Array.isArray(v.cards)) for (const c of v.cards) for (const k of ['x0', 'y0']) if (c[k] != null && !(Number.isInteger(c[k]) && c[k] >= 0 && c[k] < 99)) delete c[k];
  const ok = v && Array.isArray(v.cards);
  if (!ok) eu.inicio = { cards: INI_PADRAO(), oi: {} };
  eu.inicio.oi ||= {};
  // até aqui a saudação ficava fora da grade: entra no topo e o resto desce uma linha
  if (!eu.inicio.v2) { eu.inicio.v2 = 1; delete eu.inicio.oi.texto; if (!eu.inicio.oi.oculto && !eu.inicio.cards.some((c) => c.id === 'oi')) { for (const c of eu.inicio.cards) c.y += 1; eu.inicio.cards.unshift({ id: 'oi', x: 0, y: 0 }); } }
  return eu.inicio;
}
const dimIni = (c) => ({ w: c.w ?? CARTOES_INI[c.id].w, h: c.h ?? CARTOES_INI[c.id].h });
const cruzaIni = (a, b) => { const A = dimIni(a), B = dimIni(b); return a.x < b.x + B.w && b.x < a.x + A.w && a.y < b.y + B.h && b.y < a.y + A.h; };
/** O cartão que acabou de ser solto (ou mudou de tamanho): na próxima arrumação ele fica onde caiu e os outros saem da frente. */
let iniFixo = null;
function acomodarIni(fixo) { iniFixo = fixo; }
/** Arruma a grade com o tamanho que cada cartão tem NA TELA (Online, Salas e Conversas crescem com o conteúdo;
 *  antes a conta usava o tamanho padrão e um cartão posto embaixo de outro empurrava o de cima para baixo).
 *  1) o solto entra primeiro; os outros, de cima para baixo, no primeiro lugar livre a partir de onde estavam;
 *  2) quem foi empurrado volta a subir quando abre espaço, mas só até onde você o deixou.
 *  Até a 1.3.0 todos subiam até encostar em cima: um cartão solto mais embaixo, com um vão em cima, voltava sozinho. */
function arrumarIni(itens, fixo) {
  const cruza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  // começa de onde você deixou (x0, y0): janela menor empurra para dentro, e ao voltar a crescer o cartão volta para o lugar dele
  for (const it of itens) {
    it.w = Math.min(INI_COLS, it.w);
    const x = it.c.x0 ?? it.x, y = Math.max(it.y, it.c.y0 ?? it.y);
    it.x = Math.max(0, Math.min(INI_COLS - it.w, x)); it.y = Math.max(0, Math.min(Math.max(0, iniLinhas - it.h), y)); it.y0 = it.c.y0 ?? it.y;
  }
  const ordem = [...itens].sort((a, b) => (b.c === fixo) - (a.c === fixo) || a.y - b.y || a.x - b.x);
  const postos = [];
  for (const it of ordem) {
    if (it.c !== fixo && postos.some((o) => cruza(it, o))) {
      const x0 = it.x, y0 = it.y;
      while (postos.some((o) => cruza(it, o))) it.y++;
      // empurrado para fora da tela: vai para o lugar livre mais perto de onde estava (se houver um que caiba)
      if (it.y + it.h > iniLinhas) {
        let melhor = null;
        for (let y = 0; y + it.h <= iniLinhas; y++) for (let x = 0; x + it.w <= INI_COLS; x++) {
          const d = Math.abs(x - x0) + Math.abs(y - y0) * 2;
          if ((!melhor || d < melhor.d) && !postos.some((o) => cruza({ x, y, w: it.w, h: it.h }, o))) melhor = { x, y, d };
        }
        if (melhor) { it.x = melhor.x; it.y = melhor.y; it.y0 = Math.min(it.y0, melhor.y); }
      }
    }
    postos.push(it);
  }
  for (const it of [...postos].sort((a, b) => a.y - b.y || a.x - b.x)) {
    while (it.y > it.y0 && !postos.some((o) => o !== it && cruza({ ...it, y: it.y - 1 }, o))) it.y--;
  }
  // (até a 1.3.1 as linhas vazias de cima eram cortadas e todos subiam juntos: a linha do cartão mais alto virava a
  //  primeira da grade, e o espaço acima dela ficava fora da grade, sem onde soltar. Agora a grade começa no topo
  //  da tela e linha vazia em cima fica, para dar para pôr um cartão ali.)
}
function lugarLivreIni(id) {
  const { w, h } = CARTOES_INI[id], cards = cfgInicio().cards;
  for (let y = 0; y < 30; y++) for (let x = 0; x <= INI_COLS - w; x++) if (!cards.some((o) => cruzaIni({ id, x, y, w, h }, o))) return { x, y };
  return { x: 0, y: 30 };
}
function posIni(e, c) { const { w, h } = dimIni(c); e.style.gridColumn = `${c.x + 1} / span ${w}`; e.style.gridRow = `${c.y + 1} / span ${h}`; }
/** Muda o layout e anima cada cartão do lugar antigo para o novo. */
function flipIni(grade, mudar) {
  const antes = new Map([...grade.children].map((e) => [e.dataset.id, e.getBoundingClientRect()]));
  mudar();
  for (const e of grade.querySelectorAll('.cart')) {
    const a = antes.get(e.dataset.id), b = e.getBoundingClientRect();
    if (!a) { UI.animar(e, [{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: UI.MOLA }); continue; }
    if (a.left !== b.left || a.top !== b.top) UI.animar(e, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 340, easing: UI.MOLA });
    if (a.width !== b.width || a.height !== b.height) UI.animar(e, [{ clipPath: `inset(0 ${Math.max(0, b.width - a.width)}px ${Math.max(0, b.height - a.height)}px 0 round 34px)` }, { clipPath: 'inset(0 0 0 0 round 34px)' }], { duration: 300, easing: UI.SUAVE });
  }
}
function salvarInicio() { salvarEmBreve(); }

// ---- conteúdo de cada cartão (textos sempre por textContent)
function linhaIni(av, titulo, sub, acao) {
  const b = el('button', 'ini-lin'); b.type = 'button';
  const t = el('span', 'ini-lin-t'); t.append(el('b', '', titulo), el('small', '', sub));
  b.append(av, t); b.onclick = acao;
  return b;
}
function conteudoIni(id, d) {
  const box = el('div', 'cart-corpo');
  if (id === 'vivo') {
    const p = d.vivos[0];
    if (!p) { box.append(el('div', 'ini-vazio', 'Ninguém ao vivo')); return box; }
    const sala = salasVisiveis().find((s) => s.id === p.sala);
    const cena = el('div', 'cena'); cena.append(el('span', 'selo-vivo', 'AO VIVO'));
    cena.dataset.vivo = p.id; pintarPreviaIni(cena, previaDe(p));
    const ver = el('button', 'assistir'); ver.type = 'button'; ver.append(icone('play'), 'Assistir'); ver.onclick = () => assistirLive(p.sala, sala?.nome || '', p.id);
    cena.append(ver);
    const pe = el('div', 'pe'); const t = el('span', 'ini-lin-t'); t.append(el('b', '', `${p.nome} está ao vivo`), el('small', '', sala?.nome || ''));
    pe.append(avatar(p, 'p'), t);
    box.append(cena, pe);
  } else if (id === 'salas') {
    if (!d.salas.length) box.append(el('div', 'ini-vazio', 'Nenhuma sala com gente'));
    for (const s of d.salas.slice(0, 6)) {
      // as fotos em leque, como cartas: a de cima é a primeira; com o mouse em cima, a foto sobe e as outras abrem espaço
      const pilha = el('span', 'ini-pilha'), vis = s.membros.slice(0, 3);
      vis.forEach((m, i) => { const av = avatar(m.eu ? m : st.presenca.get(m.id) || m, 'p'); av.style.setProperty('--i', i); av.dataset.dica = m.nome || ''; pilha.append(av); }); // membros já são as pessoas (antes: procurava pela pessoa inteira e saía "?")
      if (s.membros.length > 3) { const mais = el('span', 'pilha-mais', '+' + (s.membros.length - 3)); mais.style.setProperty('--i', 3); pilha.append(mais); }
      pilha.style.setProperty('--n', Math.min(4, s.membros.length));
      const b = linhaIni(pilha, s.nome, `${s.membros.length} na sala`, () => entrarNoServidor(() => entrarSala(s.id, s.nome)));
      box.append(b);
    }
  } else if (id === 'online') {
    box.classList.add('ini-gente');
    if (!d.pessoas.length) box.append(el('div', 'ini-vazio', 'Ninguém online'));
    const primeira = !iniOnlineVistos.size;
    d.pessoas.slice(0, 12).forEach((p, i) => {
      const b = el('button', 'ini-pessoa'); b.type = 'button'; b.dataset.id = p.id;
      // quem acabou de ficar online entra com um pulinho (na primeira vez, todos em sequência)
      if (!iniOnlineVistos.has(p.id)) { b.classList.add('chegou'); b.style.animationDelay = primeira ? i * 70 + 'ms' : '0ms'; }
      const av = el('span', 'ini-av'); av.append(avatar(p, 'g'), pontoStatus(p.status)); b.append(av, el('small', '', p.nome)); b.dataset.dica = STATUS[p.status] || ''; b.onclick = (e) => { e.stopPropagation(); abrirCartaoPerfil(p, b); };
      b._dicas = [STATUS[p.status] || '', p.nome + (STATUS[p.status] ? '|' + STATUS[p.status] : '')];
      b.style.setProperty('--i', i);
      box.append(b);
    });
    if (d.pessoas.length > INI_PILHA_MAX) box.append(el('span', 'pilha-mais', '+' + (d.pessoas.length - INI_PILHA_MAX)));
    box.style.setProperty('--n', Math.min(INI_PILHA_MAX, d.pessoas.length));
    empilharQuandoApertar(box);
    iniOnlineVistos = new Set(d.pessoas.map((p) => p.id));
  } else if (id === 'conversas') {
    const lista = d.conversas;
    if (!lista.length) box.append(el('div', 'ini-vazio', 'Nenhuma conversa'));
    for (const [cid, c] of lista) {
      const av = cid.startsWith('g:') ? avatarGrupo(c, 'p') : avatar({ ...(st.presenca.get(cid) || eu.conhecidos[cid] || {}), id: cid, nome: c.nome, cor: c.cor }, 'p');
      box.append(linhaIni(av, c.nome, c.nl ? `${c.nl} nova${c.nl > 1 ? 's' : ''}` : '', () => abrirMensagens(cid)));
    }
  }
  return box;
}

/** Online num cartão pequeno: em vez de esconder quem não cabe, as fotos ficam em leque, como cartas na mão.
 *  A conta usa o tamanho do cartão (não o desenho), então ligar o leque não faz desligar de novo. */
const INI_PILHA_MAX = 7;
let iniObs = null;
function empilharQuandoApertar(box) {
  iniObs ||= new ResizeObserver((lista) => {
    for (const { target: b } of lista) {
      const pessoas = b.querySelectorAll('.ini-pessoa'), n = pessoas.length;
      if (!n) continue;
      const porLinha = Math.max(1, Math.floor((b.clientWidth - 16) / 68)), linhas = Math.max(1, Math.floor((b.clientHeight - 4) / 78));
      const pilha = n > porLinha * linhas;
      if (b.classList.contains('empilhado') === pilha) continue;
      b.classList.toggle('empilhado', pilha);
      for (const p of pessoas) if (p._dicas) p.dataset.dica = p._dicas[pilha ? 1 : 0];
    }
  });
  iniObs.disconnect(); iniObs.observe(box); // só existe um cartão Online por vez
}
function gradeIni(d, grade = el('div', 'ini-grade')) {
  medirIni(); grade.style.gridTemplateColumns = `repeat(${INI_COLS}, minmax(0, 1fr))`;
  grade.replaceChildren(); // redesenhar usa a grade que está na tela (os cartões guardam ela para arrastar)
  // cartão sem nada mostra o estado vazio, no lugar que você escolheu (escondê-lo deixava só a saudação na tela)
  const vis = cfgInicio().cards, lugar = new Map(vis.map((c) => [c, c]));
  // Online sem tamanho escolhido: a bolha cresce e encolhe com quem está online (sem passar por cima do vizinho)
  const on = vis.find((c) => c.id === 'online' && c.w == null);
  if (on) {
    const p = lugar.get(on), n = d.pessoas.length;
    const passo = (($('tela-inicio')?.clientWidth || innerWidth) - 96 + INI_GAP) / INI_COLS;
    const porLinha = (w) => Math.max(1, Math.floor((w * passo - INI_GAP - 40) / 70));
    const h = dimIni(p).h;
    const teto = Math.min(INI_COLS - p.x, ...[...lugar.values()].filter((o) => o !== p && o.x > p.x && o.y < p.y + h && p.y < o.y + dimIni(o).h).map((o) => o.x - p.x));
    let w = CARTOES_INI.online.min[0];
    while (w < teto && porLinha(w) < n) w++; // todos numa linha enquanto couber; depois quebra
    // altura também: uma linha de gente cabe num cartão baixo; mais linhas, mais alto (só se a altura não foi escolhida à mão)
    const linhasGente = Math.ceil(Math.max(1, n) / porLinha(w));
    const hAuto = on.h == null ? Math.max(1, Math.ceil((linhasGente * 80 + 30 + INI_GAP) / (INI_ALT + INI_GAP))) : p.h;
    lugar.set(on, { ...p, w, h: hAuto });
  }
  // Saudação sem largura escolhida: do tamanho do texto (nome curto, cartão estreito; quem está do lado sobe para perto)
  const oiC = vis.find((c) => c.id === 'oi' && c.w == null);
  if (oiC) lugar.set(oiC, { ...lugar.get(oiC), w: larguraOi() });
  // Salas e Conversas sem altura escolhida: do tamanho da lista (uma linha ~49 px, título e margens ~50 px); quem está embaixo desce
  for (const c of vis.filter((x) => (x.id === 'salas' || x.id === 'conversas') && x.h == null)) {
    const p = lugar.get(c);
    const n = c.id === 'salas' ? Math.min(6, d.salas.length) : Math.min(5, dmsRecentes().length);
    lugar.set(c, { ...p, h: Math.max(1, Math.min(4, Math.ceil((50 + n * 49 + INI_GAP) / (INI_ALT + INI_GAP)))) });
  }
  // sem sobreposição nem buracos, já com o tamanho de verdade; o lugar arrumado fica salvo
  const itens = vis.map((c) => { const p = lugar.get(c); return { c, x: p.x, y: p.y, ...dimIni(p) }; });
  arrumarIni(itens, iniFixo); iniFixo = null;
  for (const it of itens) { it.c.x = it.x; it.c.y = it.y; if (it.c.y0 == null) it.c.y0 = it.y0; if (it.c.x0 == null) it.c.x0 = it.x; lugar.set(it.c, { ...lugar.get(it.c), x: it.x, y: it.y }); }
  for (const c of vis) {
    const k = CARTOES_INI[c.id], e = el('section', 'cart cart-' + c.id); e.dataset.id = c.id;
    if (c.id === 'oi') { e.append(saudacaoIni()); if (c.w != null) e.classList.add('manual'); e.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); menuSaudacao({ x: ev.clientX, y: ev.clientY }, grade); }); }
    else { if (c.id !== 'vivo') e.append(el('h3', '', k.nome)); e.append(conteudoIni(c.id, d)); }
    const x = el('button', 'cart-x'); x.type = 'button'; x.append(icone('fechar')); x.setAttribute('aria-label', 'Tirar ' + k.nome);
    x.onclick = (ev) => { ev.stopPropagation(); tirarCartao(grade, c.id); };
    const alca = el('span', 'alca'); alca.setAttribute('aria-hidden', 'true');
    e.append(x, alca);
    e._lugar = lugar.get(c); posIni(e, e._lugar);
    e.onpointerdown = (ev) => (ev.target === alca ? redimIni(ev, grade, e, c) : pegarIni(ev, grade, e, c));
    grade.append(e);
  }
  return grade;
}
// a grade aberta no menu pode ter sido refeita nesse meio tempo: aí redesenha a da tela
function redesenharGrade(grade) {
  if (!grade?.isConnected) return forcarInicio();
  const d = dadosInicio(); gradeIni(d, grade);
  const t = $('tela-inicio'); if (t && grade.closest('#tela-inicio')) t._chave = chaveInicio(d); // a tela já está assim: o próximo render não refaz
}
function tirarCartao(grade, id) {
  const e = grade.querySelector(`[data-id="${id}"]`);
  const fim = () => flipIni(grade, () => { cfgInicio().cards = cfgInicio().cards.filter((c) => c.id !== id); redesenharGrade(grade); salvarInicio(); });
  const a = UI.animar(e, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.9)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
  a.finished ? a.finished.then(fim) : fim();
}
function alternarCartao(grade, id) {
  const cfg = cfgInicio();
  if (cfg.cards.some((c) => c.id === id)) return tirarCartao(grade, id);
  flipIni(grade, () => { cfg.cards.push({ id, ...lugarLivreIni(id) }); redesenharGrade(grade); salvarInicio(); });
}
function medidaGrade(grade) { const g = grade.getBoundingClientRect(); return { g, passo: (g.width + INI_GAP) / INI_COLS, alt: INI_ALT + INI_GAP }; }
/** A grade fica centralizada na tela: ganhar ou perder uma linha no meio do arraste a deslocava e o cartão caía em outro lugar.
 *  Enquanto mexe, ela fica presa onde está; ao soltar volta ao centro (com o FLIP animando). */
function congelarIni(grade) { const m = grade.parentNode; m.style.paddingTop = grade.getBoundingClientRect().top - m.getBoundingClientRect().top + 'px'; m.style.justifyContent = 'flex-start'; }
function soltarGradeIni(grade) { const m = grade.parentNode; m.style.paddingTop = m.style.justifyContent = ''; }
function pegarIni(e, grade, card, c) {
  if (e.button !== 0 || e.target.closest('button')) return;
  card.getAnimations().forEach((a) => a.cancel()); // uma animação de antes (FLIP) passaria por cima do arraste
  iniMexendo = true; // desde o toque: uma atualização antes dos 6 px trocava a grade e o arraste ficava num cartão fantasma
  // a partir do lugar do cartão na grade (offset), não do desenho na tela, e com o tamanho que ele tem na tela
  const { g, passo, alt } = medidaGrade(grade), dx0 = e.clientX - g.left - card.offsetLeft, dy0 = e.clientY - g.top - card.offsetTop;
  const tela = $('tela-inicio');
  const vista = card._lugar || c, { w, h } = dimIni(vista);
  let vaga = null, alvo = { x: c.x, y: c.y }, rolaMax = 0;
  const mover = (ev) => {
    if (!card.isConnected || ev.buttons === 0) return soltar(); // botão solto fora da janela: o cartão não fica grudado no mouse
    if (!vaga && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 6) return;
    if (!vaga) {
      // o quanto a tela rolava ANTES de pegar: o próprio cartão arrastado aumentava a área rolável, a tela rolava atrás
      // dele, ele descia mais, e a grade descia sem fim (os outros cartões sumiam lá em cima)
      rolaMax = tela ? Math.max(0, tela.scrollHeight - tela.clientHeight) : 0; tela?.classList.add('arrastando');
      congelarIni(grade); UI.esconderDica(); som('pegar'); vaga = el('div', 'vaga'); grade.append(vaga); card.classList.add('pego');
    }
    // perto da borda de cima ou de baixo, a tela rola junto, só até onde ela já ia (com a grade do tamanho da janela, quase nunca)
    const r = tela?.getBoundingClientRect();
    if (r && rolaMax) { const borda = 56, v = ev.clientY < r.top + borda ? ev.clientY - r.top - borda : ev.clientY > r.bottom - borda ? ev.clientY - r.bottom + borda : 0; if (v) tela.scrollTop = Math.max(0, Math.min(rolaMax, tela.scrollTop + Math.round(v / 3))); }
    const ga = grade.getBoundingClientRect(); // a grade pode ter rolado desde o começo do arraste
    card.style.transform = `translate(${ev.clientX - e.clientX - (ga.left - g.left)}px,${ev.clientY - e.clientY - (ga.top - g.top)}px) rotate(${Math.max(-2, Math.min(2, (ev.movementX || 0) * .3))}deg) scale(1.03)`;
    alvo = { x: Math.max(0, Math.min(INI_COLS - w, Math.round((ev.clientX - dx0 - ga.left) / passo))), y: Math.max(0, Math.min(Math.max(0, iniLinhas - h), Math.round((ev.clientY - dy0 - ga.top) / alt))) }; // até a barra de baixo
    posIni(vaga, { ...vista, ...alvo });
  };
  const soltar = () => {
    removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar); removeEventListener('blur', soltar);
    if (!vaga) { iniMexendo = false; return; }
    tela?.classList.remove('arrastando'); if (tela && tela.scrollTop > rolaMax) tela.scrollTop = rolaMax;
    vaga.remove(); card.classList.remove('pego'); card.style.transform = ''; iniMexendo = false; som('soltar');
    flipIni(grade, () => { soltarGradeIni(grade); c.x = c.x0 = alvo.x; c.y = c.y0 = alvo.y; acomodarIni(c); redesenharGrade(grade); salvarInicio(); });
  };
  // Alt+Tab ou um diálogo no meio do arraste: termina também (antes o início parava de se atualizar)
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar); addEventListener('blur', soltar);
}
function redimIni(e, grade, card, c) {
  if (e.button !== 0) return;
  e.stopPropagation(); UI.esconderDica(); iniMexendo = true; congelarIni(grade); som('pegar');
  const { passo, alt } = medidaGrade(grade), { w: w0, h: h0 } = dimIni(card._lugar || c), [mw, mh] = CARTOES_INI[c.id].min;
  const base = card._lugar || c; card.classList.add('pego', 'mudando');
  let tam = { w: w0, h: h0 };
  const mover = (ev) => {
    if (ev.buttons === 0) return soltar();
    const dx = ev.clientX - e.clientX, dy = ev.clientY - e.clientY;
    const novo = { w: Math.max(mw, Math.min(INI_COLS - base.x, Math.round(w0 + dx / passo))), h: Math.max(mh, Math.min(Math.max(mh, iniLinhas - base.y), 8, Math.round(h0 + dy / alt))) };
    if (novo.w === tam.w && novo.h === tam.h) return;
    tam = novo; posIni(card, { ...base, ...tam });
  };
  const soltar = () => {
    removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar); removeEventListener('blur', soltar);
    card.classList.remove('pego', 'mudando'); iniMexendo = false; som('soltar');
    // só um clique na alça (sem mudar o tamanho): não fixa o tamanho, os cartões que crescem sozinhos continuam crescendo
    if (tam.w === w0 && tam.h === h0) { soltarGradeIni(grade); redesenharGrade(grade); return; }
    flipIni(grade, () => { soltarGradeIni(grade); Object.assign(c, { x: base.x, x0: base.x, y: base.y, y0: base.y }, tam); acomodarIni(c); redesenharGrade(grade); salvarInicio(); });
  };
  // Alt+Tab ou um diálogo no meio do arraste: termina também (antes o início parava de se atualizar)
  addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar); addEventListener('blur', soltar);
}
/** Botão direito no fundo do início: o que aparece. */
function menuCartoes(pos) {
  const grade = $('tela-inicio').querySelector('.ini-grade'), cfg = cfgInicio();
  UI.abrirMenu(pos, [
    ...Object.entries(CARTOES_INI).map(([id, k]) => ({ texto: k.nome, marcado: cfg.cards.some((c) => c.id === id), acao: () => alternarCartao(grade, id) })),
    '-',
    { texto: 'Voltar ao padrão', acao: () => flipIni(grade, () => { cfg.cards = INI_PADRAO(); redesenharGrade(grade); salvarInicio(); }) },
  ]);
}
/** Botão direito na saudação: tamanho ou esconder (arrastar é como os cartões). */
function menuSaudacao(pos, grade) {
  const oi = cfgInicio().oi, oiC = cfgInicio().cards.find((c) => c.id === 'oi') || {};
  const tam = (t) => () => { oi.t = t; salvarInicio(); forcarInicio(); };
  UI.abrirMenu(pos, [
    { texto: 'Pequena', marcado: oi.t === 'P', acao: tam('P') },
    { texto: 'Média', marcado: !oi.t || oi.t === 'M', acao: tam('M') },
    { texto: 'Grande', marcado: oi.t === 'G', acao: tam('G') },
    '-',
    ...(oiC.w != null ? [{ texto: 'Largura automática', acao: () => { delete oiC.w; delete oiC.h; salvarInicio(); forcarInicio(); } }] : []),
    { texto: 'Esconder', acao: () => tirarCartao(grade, 'oi') },
  ]);
}
let iniCtx = null;
/** Quantas colunas o texto da saudação ocupa de verdade (fonte do título, no tamanho escolhido). */
function larguraOi() {
  const t = { P: .62, G: 1.3 }[cfgInicio().oi.t] || 1, en = eu.idioma === 'en';
  const fam = getComputedStyle(document.documentElement).getPropertyValue('--f-titulo').trim() || 'Segoe UI';
  const px = Math.min(60, Math.max(38, innerWidth * .05)) * t;
  const ctx = (iniCtx ||= document.createElement('canvas').getContext('2d'));
  const oi = saudacao();
  ctx.font = `300 ${px}px ${fam}`; let w = ctx.measureText((en ? traduzirTexto(oi) : oi) + ', ').width;
  ctx.font = `600 ${px}px ${fam}`; w += ctx.measureText(eu.nome || 'Sem nome').width;
  ctx.font = `600 15px ${fam}`; w = Math.max(w, ctx.measureText(linhaData()).width);
  const passo = (($('tela-inicio')?.clientWidth || innerWidth) - 96 + INI_GAP) / INI_COLS;
  return Math.max(CARTOES_INI.oi.min[0], Math.min(INI_COLS, Math.ceil((w * 1.08 + 40 + INI_GAP) / passo)));
}
function forcarInicio() { const t = $('tela-inicio'); if (t) t._chave = ''; renderInicioTela(); }

function saudacaoIni() {
  const oi = cfgInicio().oi, box = el('div', 'ini-oi' + (oi.t ? ' t-' + oi.t : ''));
  const h1 = el('h1', 'grande'); h1.append(saudacao() + ', ', meuNome());
  box.append(h1, el('div', 'ini-data', linhaData()));
  return box;
}
/** A pílula do meio da barra (início, servidores, +, mensagens): a mesma no início e dentro do servidor. */
function pilulaBarra(d, inicio) {
  const pil = el('div', 'ini-pilula');
  const casa = el('button', 'ic' + (inicio ? ' on' : '')); casa.type = 'button'; casa.append(icone(inicio ? 'casaAberta' : 'casa')); casa.dataset.dica = 'Início';
  if (!inicio) casa.onclick = () => mostrarInicio(true);
  const srvs = botoesServidores('doca-item srv', !inicio && !st.modoMsgs, 'ic mais');
  const conv = el('button', 'ic conv' + (st.modoMsgs && !inicio ? ' on' : '')); conv.type = 'button'; conv.append(icone(st.modoMsgs && !inicio ? 'envelopeAberto' : 'envelope')); conv.dataset.dica = 'Mensagens';
  conv.onclick = () => (st.modoMsgs && !inicio ? sairMensagens() : abrirMensagens());
  if (d.naoLidas) conv.append(el('span', 'conta aviso', d.naoLidas > 99 ? '99+' : String(d.naoLidas)));
  const lupa = el('button', 'ic busca'); lupa.type = 'button'; lupa.append(icone('lupa')); lupa.dataset.dica = 'Buscar|Ctrl+K';
  lupa.onclick = () => abrirBuscaRapida();
  pil.append(casa, el('span', 'sep'), ...srvs, el('span', 'sep'), conv, lupa);
  for (const b of pil.querySelectorAll('button')) if (b.dataset.dica && !b.getAttribute('aria-label')) b.setAttribute('aria-label', b.dataset.dica.split('|')[0]);
  return pil;
}

// ------------------------------------------------------------ desenhar (só quando algo mudou)
/** Tudo o que aparece na tela inicial: mudou algo daqui, redesenha (o estilo do nome e o clima também). */
function chaveInicio(d) {
  return JSON.stringify([st.sala, st.salaSrv, eu.nome, eu.cor, eu.fotoId, eu.semBorda, eu.status, eu.tag?.t, eu.grupo, st.srv, servidoresDaBarra(), eu.servidores.map((e) => [e.nome, e.fotoTem]), eu.inicio, st.grupoFotoTem, d.pessoas.map((p) => [p.id, p.nome, p.sala, p.transmitindo, p.status, p.fotoId]),
    d.salas.map((s) => [s.id, s.nome, s.membros.map((m) => [m.id, m.fotoId, m.nome])]), d.conversas, d.naoLidas, new Date().getHours(), climaAgora?.temp, eu.clima?.ligado, st.fotos.size,
    eu.gradNome, eu.gradNomeAng, eu.gradNomeEstilo, eu.fonteNome, eu.nomeContorno, eu.nomeSombra]);
}
function renderInicioTela() {
  const tela = $('tela-inicio');
  if (!noInicio || !tela || iniMexendo) return;
  // no início o servidor fica por trás, quase invisível: se uma troca rápida deixou ele aceso (a coluna da direita
  // aparecia por cima do fundo, como uma sombra), apaga aqui
  const raiz = document.documentElement;
  if (!raiz.classList.contains('no-inicio') && !tela.getAnimations().some((a) => a.playState === 'running')) {
    raiz.classList.add('no-inicio'); document.querySelector('.app').inert = true;
    for (const id of ['coluna-salas', 'palco', 'coluna-online']) $(id)?.getAnimations().forEach((a) => a.cancel());
  }
  const d = dadosInicio();
  const chave = chaveInicio(d);
  renderDocaServidor();
  if (tela._chave === chave) { previaIni(tela, d); return; }
  const primeira = !tela._chave;
  const meio = el('div', 'ini-meio');
  meio.append(gradeIni(d));
  tela._chave = chaveInicio(d); // depois da grade, que guarda a arrumação (senão o próximo render refazia tudo de novo)
  tela.replaceChildren(meio, el('div', 'ini-espaco')); // a barra de baixo é a #barra-srv, fixa por cima
  if (primeira) requestAnimationFrame(() => ondaEntrada(tela.querySelectorAll('.ini-grade > .cart'), 120));
}
/** A prévia da live no cartão do Início troca sozinha (antes, cada prévia nova, a cada 30 s, refazia a tela inteira). */
function pintarPreviaIni(cena, img) {
  if (!img || cena._img === img) return;
  cena._img = img; cena.classList.add('com-previa'); cena.style.backgroundImage = `url("${img}")`;
}
function previaIni(tela, d) {
  const p = d.vivos[0], cena = tela.querySelector('.cena[data-vivo]');
  if (p && cena?.dataset.vivo === p.id) pintarPreviaIni(cena, previaDe(p));
}
/** O número ao lado do logo: a versão instalada, ou a nova (acesa) quando houver. */
function pintarVersaoLogo() {
  const v = $('versao-logo');
  if (!v) return;
  const nova = st.atualizacao?.versao;
  v.textContent = nova || st.versao || '';
  v.classList.toggle('tem-nova', !!nova);
  v.classList.toggle('tem-build', !nova && !!st.buildNovo); // melhorias na mesma versão: outra cor
  if (nova) v.dataset.dica = 'Clique para atualizar';
  else if (st.buildNovo) v.dataset.dica = `Melhorias na ${st.versao}|Clique para atualizar`;
  else delete v.dataset.dica;
}
/** Hora e clima: na ponta da barra de baixo. O logo fica no pé da coluna da direita (como no trilho), não na barra. */
function levarMarca() {
  const m = document.querySelector('.marca:not(.marca-coluna)');
  if (!m) return;
  const logo = $('marca-icone');
  if (logo && logo.parentNode === m) {
    const pe = el('div', 'marca marca-coluna');
    m.parentNode.insertBefore(pe, m.nextSibling);
    // a versão na frente do logo: apagada, acende com o mouse em cima ou com versão nova
    const v = el('span', 'versao-logo'); v.id = 'versao-logo';
    v.onclick = () => logo.onclick?.();
    v.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); mostrarNovidades(true); };
    pe.append(v, logo);
    // a versão sai de dentro do logo com o mouse em cima; volta pouco depois de sair, e só sai de novo depois de uma pausa
    let fora = null, ultimo = 0, vem = null;
    const mostra = () => {
      clearTimeout(fora);
      if (pe.classList.contains('mostra-versao') || vem) return;
      const falta = Math.max(0, 600 - (performance.now() - ultimo));
      vem = setTimeout(() => { vem = null; pe.classList.add('mostra-versao'); }, falta);
    };
    const esconde = () => {
      clearTimeout(vem); vem = null;
      fora = setTimeout(() => { if (pe.classList.contains('mostra-versao')) { pe.classList.remove('mostra-versao'); ultimo = performance.now(); } }, 260);
    };
    logo.addEventListener('pointerenter', mostra); v.addEventListener('pointerenter', mostra);
    logo.addEventListener('pointerleave', esconde); v.addEventListener('pointerleave', esconde);
    pintarVersaoLogo();
  }
  m._casa ||= { pai: m.parentNode, depois: m.nextSibling };
  const fim = $('barra-srv')?.querySelector('.ini-barra-fim');
  if (fim) fim.append(m); else if (m.parentNode !== m._casa.pai) m._casa.pai.insertBefore(m, m._casa.depois);
}

/** Online discreto embaixo do ícone (o número verde em destaque parecia aviso); aviso de verdade é vermelho:
 *  bolinha com mensagem nova numa sala, @ se citaram você. */
function marcasServidor(srv, n, id = st.srv) {
  const av = avisosSalas(id);
  if (n) srv.append(el('span', 'online-n', String(n)));
  if (av.mencoes) srv.append(el('span', 'conta aviso', '@'));
  else if (av.nl) srv.append(el('span', 'ponto-aviso'));
}
// Dentro do servidor fica a mesma barra do início: você (com microfone, fone e configurações), a pílula e a hora com o logo.
let srvSegurando = false; // segurando ou arrastando um servidor da barra: ela não se refaz no meio
function renderDocaServidor() {
  if (srvSegurando) return;
  document.documentElement.classList.add('doca-fixa');
  let barra = $('barra-srv');
  if (!barra) {
    barra = el('div', 'ini-barra barra-srv'); barra.id = 'barra-srv';
    const eu = document.querySelector('.painel-eu'), pilEu = el('div', 'ini-pilula pil-eu');
    // a chamada (câmera, tela, sair) entra na mesma pílula do microfone e do fone; ela fica verde durante a chamada
    pilEu.append($('btn-mic'), $('btn-fone'), $('cartao-voz')); eu.append(pilEu);
    barra.append(eu, el('span', 'barra-meio'), el('span', 'ini-barra-fim'));
    document.body.append(barra);
    levarMarca();
  }
  const d = dadosInicio();
  // só o servidor da chamada importa: trocar de canal no mesmo servidor não refaz a pílula (as fotos piscavam)
  const chave = JSON.stringify([st.sala && !st.privada ? st.salaSrv || 'geral' : '', !!st.sala, eu.srvsFixos, eu.grupo, st.grupoFotoTem, st.srv, noInicio, servidoresDaBarra(), eu.servidores.map((e) => [e.nome, e.fotoTem]), [...st.presenca.values()].map((p) => p.srvs.join()), d.pessoas.length, d.vivos.length, d.naoLidas, !!st.modoMsgs, avisosSalas()]);
  if (barra._chave === chave) return;
  barra._chave = chave;
  const pil = pilulaBarra(d, noInicio);
  pil.append(el('span', 'sep'), $('btn-config')); // configurações no fim da pílula (o seu nome também abre)
  // a pílula é refeita: o servidor que entrou (ou saiu) da chamada começa no estado de antes e anda até o novo
  const antes = new Set([...barra.querySelectorAll('.doca-item.na-chamada')].map((b) => b.dataset.srv));
  const mudaram = [...pil.querySelectorAll('.doca-item[data-srv]')].filter((b) => antes.has(b.dataset.srv) !== b.classList.contains('na-chamada'));
  for (const b of mudaram) b.classList.toggle('na-chamada');
  // a foto de cada servidor é a mesma de antes (refeita, ela piscava cada vez que alguém entrava ou saía)
  const velhas = new Map([...barra.querySelectorAll('.doca-item[data-srv] > .doca-foto')].map((f) => [f.parentNode.dataset.srv, f]));
  for (const f of pil.querySelectorAll('.doca-item[data-srv] > .doca-foto')) { const v = velhas.get(f.parentNode.dataset.srv); if (v && v.outerHTML === f.outerHTML) f.replaceWith(v); }
  barra.querySelector('.barra-meio').replaceChildren(pil);
  if (mudaram.length && !UI.semMovimento()) { void pil.offsetWidth; for (const b of mudaram) b.classList.toggle('na-chamada'); }
  else for (const b of mudaram) b.classList.toggle('na-chamada');
}
// som baixinho nos ícones da barra (início, servidores, mensagens, busca, configurações)
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('#barra-srv .barra-meio .ic, #barra-srv .barra-meio .doca-item');
  if (b && !b.disabled) som('aba');
}, true);

// ------------------------------------------------------------ gelatina: o mesmo balanço das bandeiras do idioma
// Ao entrar com o mouse, o cartão, a linha, a pessoa ou o botão da pílula dá uma tremidinha de gelatina e para.
// Só na entrada (redesenhar a tela com o mouse parado em cima não repete) e nunca no modo calmo.
const GEL_ALVOS = '.cart, .ini-lin, .ini-pessoa, .ini-pilula .ic, .ini-pilula .srv, .bandeira, .perfil-balao, .paleta-tema, .paleta-fundo';
document.addEventListener('pointerover', (e) => {
  const a = e.target.closest?.(GEL_ALVOS);
  if (!a || a.contains(e.relatedTarget) || iniMexendo || UI.semMovimento() || a.classList.contains('pego')) return;
  if (performance.now() - (a._gel || 0) < 500) return;
  a._gel = performance.now();
  a.classList.remove('gel'); void a.offsetWidth; a.classList.add('gel');
}, { passive: true });
document.addEventListener('animationend', (e) => { if (e.animationName.startsWith('gel-')) e.target.classList.remove('gel'); });
