'use strict';
// Peças de interface que não dependem do estado do app:
// dica ao passar o mouse, menu próprio do botão direito, sons do app e movimento.

const UI = (() => {
  const SUAVE = 'cubic-bezier(.22,1,.36,1)';
  const MOLA = 'cubic-bezier(.34,1.56,.64,1)';
  const menosMov = matchMedia('(prefers-reduced-motion: reduce)'); // uma vez só (era criado de novo a cada quadro)
  const semMovimento = () => document.documentElement.classList.contains('calmo') || menosMov.matches;
  const parado = { finished: Promise.resolve(), cancel() {} };
  function animar(el, quadros, op) {
    if (!el || semMovimento() || !el.animate) return parado;
    return el.animate(quadros, op);
  }
  /** Tira um item de uma lista sem sumir seco: encolhe a altura e some de lado, depois sai do DOM. */
  function sair(no, lado = 10) {
    if (!no?.isConnected || no._saindo) return;
    if (semMovimento() || !no.offsetHeight) { no.remove(); return; }
    no._saindo = true;
    const cs = getComputedStyle(no), h = no.offsetHeight;
    no.style.overflow = 'hidden'; no.style.pointerEvents = 'none';
    const a = no.animate([
      { opacity: 1, transform: 'none', height: h + 'px', marginTop: cs.marginTop, marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
      { opacity: 0, transform: `translateX(${lado}px) scale(.96)`, offset: .55 },
      { opacity: 0, transform: `translateX(${lado}px) scale(.96)`, height: '0px', marginTop: '0px', marginBottom: '0px', paddingTop: '0px', paddingBottom: '0px' },
    ], { duration: 320, easing: SUAVE, fill: 'forwards' });
    const fim = () => no.remove();
    a.finished.then(fim, fim);
  }
  function novo(tag, cls, texto) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = texto;
    return e;
  }

  // ------------------------------------------------------------ dica ao passar o mouse
  // data-dica="Título|texto"  (ou el._dica = () => Node)  ·  data-dica-tipo="alerta" = amarela
  const dica = novo('div', 'dica oculto');
  dica.setAttribute('role', 'tooltip');
  // na camada de cima (popover): fica sobre qualquer diálogo aberto
  dica.popover = 'manual';
  const fecharPop = () => { try { if (dica.matches(':popover-open')) dica.hidePopover(); } catch {} };
  let alvoDica = null, relogioDica = null;
  function esconderDica() {
    clearTimeout(relogioDica);
    alvoDica = null;
    dica.classList.add('oculto');
    fecharPop();
  }
  function mostrarDica(a) {
    const conteudo = a._dica ? a._dica() : null;
    if (!conteudo && !a.dataset.dica) return;
    dica.replaceChildren();
    if (conteudo) dica.append(conteudo);
    else {
      const [titulo, txt] = a.dataset.dica.split('|');
      if (txt != null) { dica.append(novo('b', '', titulo), txt); } else dica.append(titulo);
    }
    dica.className = 'dica' + (a.dataset.dicaTipo === 'alerta' ? ' alerta' : '');
    if (!dica.isConnected) document.body.append(dica);
    fecharPop();
    try { dica.showPopover(); } catch {}
    const r = a.getBoundingClientRect(), d = dica.getBoundingClientRect();
    const lado = a.dataset.dicaLado;
    let x, y;
    if (lado === 'direita') { x = r.right + 10; y = r.top + r.height / 2 - d.height / 2; }
    else {
      x = r.left + r.width / 2 - d.width / 2;
      y = r.top - d.height - 10;
      if (y < 8) y = r.bottom + 10;
    }
    dica.style.left = Math.max(8, Math.min(innerWidth - d.width - 8, x)) + 'px';
    dica.style.top = Math.max(8, Math.min(innerHeight - d.height - 8, y)) + 'px';
    animar(dica, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: SUAVE });
  }
  /** Mostra uma dica presa a um elemento por alguns segundos (resposta rápida a um clique). */
  function dicaRapida(alvo, texto, ms = 2600) {
    esconderDica();
    const antes = alvo.dataset.dica;
    alvo.dataset.dica = texto;
    mostrarDica(alvo);
    if (antes == null) delete alvo.dataset.dica; else alvo.dataset.dica = antes;
    clearTimeout(alvo._dicaRapida);
    alvo._dicaRapida = setTimeout(() => { if (!alvoDica) { dica.classList.add('oculto'); fecharPop(); } }, ms);
  }
  // title vira a dica de vidro (antes, uns 90 botões mostravam a dica cinza do Windows)
  const deTitulo = (alvo) => {
    const t = alvo?.closest?.('[title]');
    if (!t || !t.title || t._dica || (t.dataset.dica && !t._deTitulo)) return;
    t.dataset.dica = t.title; t._deTitulo = true;
    if (!t.hasAttribute('aria-label')) t.setAttribute('aria-label', t.title);
    t.removeAttribute('title');
  };
  document.addEventListener('pointerover', (e) => {
    deTitulo(e.target);
    const a = e.target.closest?.('[data-dica], .tem-dica');
    if (a === alvoDica) return;
    esconderDica();
    if (!a) return;
    alvoDica = a;
    relogioDica = setTimeout(() => { if (alvoDica === a && a.isConnected) mostrarDica(a); }, 700); // rápido demais atrapalhava
  });
  document.addEventListener('pointerdown', esconderDica, true);
  // pelo teclado (Tab) a dica também aparece: os "?" de ajuda eram feitos para isso e não mostravam nada
  document.addEventListener('focusin', (e) => {
    deTitulo(e.target);
    const a = e.target.closest?.('[data-dica], .tem-dica');
    if (!a || a === alvoDica || !a.matches(':focus-visible')) return;
    esconderDica(); alvoDica = a;
    relogioDica = setTimeout(() => { if (alvoDica === a && a.isConnected) mostrarDica(a); }, 300);
  });
  document.addEventListener('focusout', (e) => { if (e.target === alvoDica) esconderDica(); });
  // todo clique responde: o botão afunda e volta com mola (só no clique, nada parado)
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button:not(.sw):not(.config-aba):not([disabled]), .ini-lin');
    if (!b || semMovimento()) return;
    b.classList.remove('clique-mola'); void b.offsetWidth; b.classList.add('clique-mola');
    b.addEventListener('animationend', () => b.classList.remove('clique-mola'), { once: true });
  });
  // onda de água: no clique dos botões principais, um anel claro abre a partir do dedo e some
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || semMovimento()) return;
    const b = e.target.closest?.('.btn:not(.fantasma):not([disabled]), .gota, .orbe, .cart-vivo .assistir');
    if (!b) return;
    const r = b.getBoundingClientRect(), raio = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY));
    const caixa = novo('span', 'onda-caixa'), o = novo('span', 'onda-clique');
    o.style.cssText = `left:${e.clientX - r.left - raio}px;top:${e.clientY - r.top - raio}px;width:${raio * 2}px;height:${raio * 2}px`;
    caixa.append(o); b.append(caixa);
    o.animate([{ transform: 'scale(.08)', opacity: .6 }, { opacity: .38, offset: .45 }, { transform: 'scale(1)', opacity: 0 }], { duration: 640, easing: SUAVE }).finished.then(() => caixa.remove(), () => caixa.remove());
  }, { passive: true });
  // luz que segue o mouse: um reflexo de vidro sob o ponteiro e a borda acesa do lado dele (só com o mouse em cima e mexendo)
  const LUZ_ALVOS = '.cart, .conv-item, .cartao-voz, .cartao-perfil, .paleta, .btn:not(.fantasma):not(.pequeno), .cartao-sala, .membro.vidro, .ini-pilula .srv, .ini-pilula .ic, .dlg-config .tema-opcao, .cartao-cfg, .gota:not(.desligado)';
  let luzAlvo = null, luzQuadro = 0, luzX = 0, luzY = 0;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || semMovimento()) return;
    luzX = e.clientX; luzY = e.clientY;
    const alvo = e.target.closest?.(LUZ_ALVOS);
    if (alvo !== luzAlvo) { luzAlvo?.classList.remove('luz-on'); luzAlvo = alvo; }
    if (!alvo || luzQuadro) return;
    luzQuadro = requestAnimationFrame(() => {
      luzQuadro = 0;
      const a = luzAlvo;
      if (!a?.isConnected) return;
      if (!a._luz?.isConnected) {
        const cs = getComputedStyle(a);
        if (cs.position === 'static') a.style.position = 'relative';
        a._luz = novo('span', 'luz-vidro'); a.append(a._luz);
        // o reflexo cobre a borda de verdade (antes ficava por dentro dela e o aro aceso desenhava uma segunda borda);
        // quando o elemento corta o que passa da borda, o aro sai e o reflexo fica com os cantos de dentro
        const bw = parseFloat(cs.borderTopWidth) || 0;
        if (bw && cs.overflow === 'visible') a._luz.style.inset = -bw + 'px';
        else if (bw) { a._luz.classList.add('sem-aro'); a._luz.style.borderRadius = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => `max(0px, calc(${cs['border' + k + 'Radius'].split(' ')[0]} - ${bw}px))`).join(' '); }
      }
      const r = a.getBoundingClientRect(), x = luzX - r.left, y = luzY - r.top;
      a.style.setProperty('--mx', x.toFixed(0) + 'px'); a.style.setProperty('--my', y.toFixed(0) + 'px');
      a.style.setProperty('--mr', Math.max(r.width, r.height).toFixed(0) + 'px');
      a.classList.add('luz-on');
    });
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { luzAlvo?.classList.remove('luz-on'); luzAlvo = null; });
  // chave (liga/desliga): a bolinha estica para o lado em que vai e volta com mola; ligando, um brilho sai em volta
  document.addEventListener('click', (e) => {
    const sw = e.target.closest?.('.sw');
    if (!sw || semMovimento()) return;
    const antes = sw.classList.contains('on');
    setTimeout(() => {
      const on = sw.classList.contains('on');
      if (on === antes) return;
      sw.classList.remove('estica', 'liga', 'desliga'); void sw.offsetWidth; sw.classList.add('estica', on ? 'liga' : 'desliga');
      clearTimeout(sw._tEst); sw._tEst = setTimeout(() => sw.classList.remove('estica', 'liga', 'desliga'), 560);
    });
  });
  // brilho Aero dos botões principais: começa com o mouse e vai até o fim mesmo se o mouse sair
  document.addEventListener('pointerover', (e) => {
    const b = e.target.closest?.('.btn.primario, .btn.verde, .cartao-sala');
    if (!b || b.classList.contains('brilha') || semMovimento() || Date.now() - (b._brilhou || 0) < 8000) return;
    b._brilhou = Date.now();
    b.classList.add('brilha');
    setTimeout(() => b.classList.remove('brilha'), 1550);
  });
  addEventListener('blur', esconderDica);

  // ------------------------------------------------------------ menu próprio
  // itens: { texto, acao, icone?(Node), marcado?, perigo?, desativado?, dica? } | '-' | { volume: { rotulo, valor, min, max, aoMudar } }
  const menu = novo('div', 'menu-app oculto');
  menu.setAttribute('role', 'menu');
  menu.popover = 'manual'; // na camada de cima: aparece também sobre um diálogo aberto (configurações)
  const esconderMenu = () => { menu.classList.add('oculto'); try { if (menu.matches(':popover-open')) menu.hidePopover(); } catch {} };
  let aoFecharMenu = null;
  function fecharMenu() {
    if (menu.classList.contains('oculto') || menu.classList.contains('fechando')) return;
    if (semMovimento()) esconderMenu();
    else {
      menu.classList.add('fechando');
      menu._t = setTimeout(() => { menu.classList.remove('fechando'); esconderMenu(); }, 120);
    }
    const f = aoFecharMenu; aoFecharMenu = null; f?.();
  }
  /** Abre na posição (x, y) da tela, ou acima/abaixo de um elemento com { ancora }. */
  let posItem = { x: 100, y: 100 }; // onde estava o último item clicado de um menu (para abrir um segundo menu ali)
  function abrirMenu(pos, itens, opcoes = {}) {
    fecharMenu();
    clearTimeout(menu._t); menu.classList.remove('fechando');
    esconderDica();
    menu.replaceChildren();
    for (const it of itens) {
      if (!it) continue;
      if (it === '-') { menu.append(novo('div', 'sep')); continue; }
      if (it.rotulo) { menu.append(novo('div', 'rotulo-menu', it.rotulo)); continue; }
      if (it.elemento) { menu.append(it.elemento); continue; }
      // fileira de atalhos com ícone (o mais usado, sem uma linha para cada)
      if (it.acoes) {
        const fila = novo('div', 'menu-acoes');
        for (const a of it.acoes.filter(Boolean)) {
          const b = novo('button', 'menu-acao' + (a.perigo ? ' perigo' : '')); b.type = 'button';
          b.append(a.icone); b.dataset.dica = a.texto; b.setAttribute('aria-label', a.texto);
          b.onclick = () => { fecharMenu(); a.acao?.(); };
          fila.append(b);
        }
        if (fila.children.length) menu.append(fila);
        continue;
      }
      if (it.volume) {
        const v = it.volume;
        const box = novo('div', 'volume');
        const r = novo('input'); r.type = 'range'; r.min = v.min ?? 0; r.max = v.max ?? 200; r.value = v.valor;
        const val = novo('span', 'valor', r.value + '%');
        const linha = novo('div', 'linha-vol'); linha.append(novo('span', '', v.rotulo), val);
        r.oninput = () => { val.textContent = r.value + '%'; v.aoMudar(+r.value); };
        box.append(linha, r);
        menu.append(box);
        continue;
      }
      const b = novo('button', 'item' + (it.perigo ? ' perigo' : '') + (it.marcado ? ' marcado' : ''));
      b.type = 'button';
      b.setAttribute('role', it.marcado != null ? 'menuitemcheckbox' : 'menuitem');
      if (it.marcado != null) b.setAttribute('aria-checked', String(!!it.marcado));
      b.disabled = !!it.desativado;
      if (it.icone) b.append(it.icone); else if (it.voltar) b.append(novo('span', 'seta-volta', '‹'));
      b.append(novo('span', 'txt', it.texto));
      if (it.marcado) b.append(novo('span', 'certo', '✓'));
      if (it.dica) { b.dataset.dica = it.dica; b.dataset.dicaLado = 'direita'; }
      if (it.sub) {
        // um grupo de itens: abre no lugar do menu, com "voltar" em cima (sem lista comprida de uma vez)
        b.classList.add('com-sub'); b.append(novo('span', 'seta-sub', '›'));
        b.onclick = () => {
          const r = menu.getBoundingClientRect(), sub = it.sub.filter(Boolean);
          // trocar para o grupo (e voltar) não é fechar: o "ao fechar" de quem abriu o menu só roda no fim de verdade
          aoFecharMenu = null;
          abrirMenu({ x: r.left, y: r.top }, [{ voltar: true, texto: it.texto, acao: () => { aoFecharMenu = null; abrirMenu({ x: r.left, y: r.top }, itens, opcoes); } }, ...sub], { ...opcoes, sub: true });
        };
        menu.append(b);
        continue;
      }
      if (it.voltar) b.classList.add('voltar');
      b.onclick = () => { const r = b.getBoundingClientRect(); posItem = { x: r.left + 12, y: r.top }; if (it.voltar) { it.acao(); return; } fecharMenu(); it.acao?.(); };
      menu.append(b);
    }
    if (!menu.children.length) return;
    [...menu.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 12))); // itens entram em cascata
    menu.classList.remove('oculto');
    if (!menu.isConnected) document.body.append(menu);
    try { if (!menu.matches(':popover-open')) menu.showPopover(); } catch {}
    aoFecharMenu = opcoes.aoFechar || null;
    const m = menu.getBoundingClientRect();
    let x, y;
    if (pos.ancora) {
      const r = pos.ancora.getBoundingClientRect();
      x = r.left; y = r.top - m.height - 8;
      if (y < 8) y = r.bottom + 8;
    } else { x = pos.x; y = pos.y; if (y + m.height > innerHeight - 8) y = pos.y - m.height; }
    if (x + m.width > innerWidth - 8) x = innerWidth - m.width - 8;
    menu.style.left = Math.max(8, x) + 'px';
    menu.style.top = Math.max(8, y) + 'px';
    // cresce a partir de onde foi aberto (do botão ou do clique)
    const acima = pos.ancora && y < pos.ancora.getBoundingClientRect().top;
    menu.style.transformOrigin = (pos.ancora ? 'left ' : (x < (pos.x ?? x) ? 'right ' : 'left ')) + (acima || (!pos.ancora && y < pos.y) ? 'bottom' : 'top');
    animar(menu, opcoes.sub ? [{ opacity: 0, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: SUAVE });
    menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target)) fecharMenu(); }, true);
  document.addEventListener('keydown', (e) => {
    if (menu.classList.contains('oculto')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fecharMenu(); return; } // sem o preventDefault, fechava também o diálogo por baixo
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const bs = [...menu.querySelectorAll('button:not(:disabled)')];
      const i = bs.indexOf(document.activeElement);
      bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]?.focus();
      e.preventDefault();
    }
  }, true);
  addEventListener('blur', fecharMenu);
  addEventListener('resize', fecharMenu);

  // ------------------------------------------------------------ sons do app (sintetizados, sem arquivos)
  let ctx = null, saida = '', mestre = null;
  function contexto() {
    // buffer maior (playback): com o app ocupado (mutar, entrar ou sair de sala) o som não engasga; o atraso não se nota
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'playback' });
      if (saida) ctx.setSinkId?.(saida).catch(() => {});
      // Saída: um ganho e um "teto macio" (curva que só arredonda o que passa de 0,6). Antes era um compressor, e ele
      // estragava o Cristal: compressor do navegador sobe o volume sozinho (ganho de compensação, ~+5 dB) e, com ataque
      // rápido, fica abrindo e fechando em cima das notas longas e agudas: era daí o "crocante". A curva não mexe no
      // som normal e não tem tempo de ataque (não "bombeia").
      const curva = new Float32Array(2049);
      for (let i = 0; i < curva.length; i++) {
        const x = (i / 1024) - 1, a = Math.abs(x);
        curva[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.4 * Math.tanh((a - 0.6) / 0.4));
      }
      const teto = ctx.createWaveShaper(); teto.curve = curva; teto.oversample = '4x';
      mestre = ctx.createGain(); mestre.gain.value = 0.9;
      mestre.connect(teto).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  function nota(c, freq, ini, dur, vol, tipo = 'sine', ataque = 0.012) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.value = freq;
    const t = c.currentTime + 0.03 + ini; // uma folguinha: se o app estiver ocupado nesse instante, o começo da nota não se perde
    g.gain.value = 0; // o ganho nasce em 1: cortada antes de começar, a nota tocava no volume cheio (o "tom diferente" ao repetir rápido)
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(ataque, dur * 0.4)); // nota curta: o ataque nunca passa do fim (senão a nota parava no meio do volume)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(mestre);
    o.start(t); o.stop(t + dur + 0.02);
    return { o, g, t };
  }
  // tecla de máquina de escrever: "tec" de ruído curtinho e filtrado. Para não soar repetido ao digitar rápido,
  // são 6 estalos diferentes (cada um com seu corpo e duração) e, a cada tecla, tom, timbre e volume mudam um pouco.
  // Apagar é um toque ainda mais leve e mais grave.
  let estalos = null, ultimoEstalo = 0, ultimoN = -1;
  function criarEstalos(c) {
    estalos = [];
    for (let n = 0; n < 6; n++) {
      const dur = 0.022 + n * 0.004, b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
      const d = b.getChannelData(0), queda = 0.12 + Math.random() * 0.1, corpo = 180 + Math.random() * 160;
      for (let i = 0; i < d.length; i++) {
        const t = i / c.sampleRate;
        d[i] = ((Math.random() * 2 - 1) * 0.9 + Math.sin(2 * Math.PI * corpo * t) * 0.08) * Math.exp(-i / (d.length * queda)); // quase só o "tec", pouco corpo grave
      }
      estalos.push(b);
    }
  }
  // os outros jeitos de digitar (escolha em Voz e câmera › Sons do app); "padrao" é o de baixo
  let estiloTecla = 'padrao';
  const rnd = (a, b) => a + Math.random() * (b - a);
  function tomCurto(c, { f, f2, dur, vol, tipo = 'sine', t0 = 0 }) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.02 + t0;
    o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(mestre); o.start(t); o.stop(t + dur + 0.02);
  }
  function ruidoCurto(c, { f, q = 1, vol, tipo = 'bandpass', taxa = 1 }) {
    if (!estalos) criarEstalos(c);
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = estalos[Math.floor(Math.random() * estalos.length)]; s.playbackRate.value = taxa;
    fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol;
    s.connect(fl).connect(g).connect(mestre); s.start(c.currentTime + 0.02);
  }
  const TECLAS = {
    pesado: (c, v, ap) => { ruidoCurto(c, { f: ap ? 1400 : rnd(1800, 2600), q: 1.4, vol: (ap ? 0.04 : rnd(0.06, 0.08)) * v }); tomCurto(c, { f: ap ? 140 : rnd(170, 230), f2: ap ? 100 : 120, dur: 0.05, vol: (ap ? 0.04 : 0.05) * v }); },
    bolha: (c, v, ap) => tomCurto(c, ap ? { f: 600, f2: 380, dur: 0.06, vol: 0.03 * v } : { f: rnd(820, 1150), f2: rnd(560, 700), dur: 0.055, vol: rnd(0.035, 0.05) * v }),
    vidro: (c, v, ap) => { if (ap) { tomCurto(c, { f: 1500, dur: 0.05, vol: 0.018 * v, tipo: 'triangle' }); return; } const f = rnd(2300, 3200); tomCurto(c, { f, dur: 0.05, vol: rnd(0.018, 0.028) * v, tipo: 'triangle' }); tomCurto(c, { f: f * 2.01, dur: 0.03, vol: 0.006 * v }); },
    gota: (c, v, ap) => { if (ap) { tomCurto(c, { f: 900, f2: 600, dur: 0.05, vol: 0.028 * v }); return; } const f = rnd(1100, 1600); tomCurto(c, { f: f * 0.7, f2: f * 1.5, dur: 0.04, vol: rnd(0.03, 0.045) * v }); },
  };
  function definirTecla(estilo) { estiloTecla = TECLAS[estilo] ? estilo : 'padrao'; }
  function tecla(c, volume, apagar) {
    if (TECLAS[estiloTecla]) { TECLAS[estiloTecla](c, volume, apagar); return; }
    if (!estalos) criarEstalos(c);
    const agora = performance.now(), rapido = agora - ultimoEstalo < 60;
    ultimoEstalo = agora;
    let n = Math.floor(Math.random() * estalos.length);
    if (n === ultimoN) n = (n + 1) % estalos.length; // nunca o mesmo duas vezes seguidas
    ultimoN = n;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), passa = c.createBiquadFilter(), g = c.createGain();
    s.buffer = estalos[n];
    passa.type = 'highpass'; passa.frequency.value = apagar ? 900 : 1600; // tira o "abafado"
    s.playbackRate.value = apagar ? 0.7 + Math.random() * 0.1 : 0.88 + Math.random() * 0.3;
    f.type = 'bandpass';
    f.frequency.value = apagar ? 1700 + Math.random() * 400 : 3400 + Math.random() * 2200;
    f.Q.value = 0.6 + Math.random() * 0.6;
    // bem baixo; digitando rápido fica um pouco mais baixo ainda
    g.gain.value = (apagar ? 0.03 : 0.05 + Math.random() * 0.025) * (rapido ? 0.8 : 1) * volume;
    s.connect(passa).connect(f).connect(g).connect(mestre);
    s.start();
  }
  // trocar de aba: um toque bem baixinho, cada vez uma nota (repetir o mesmo som cansava)
  const NOTAS_ABA = [784, 880, 988, 1175, 1319, 1568];
  let ultimaAba = -1;
  function aba(c, volume) {
    let n = Math.floor(Math.random() * NOTAS_ABA.length);
    if (n === ultimaAba) n = (n + 2) % NOTAS_ABA.length;
    ultimaAba = n;
    const t = c.currentTime + 0.01, o = c.createOscillator(), g = c.createGain(), f = NOTAS_ABA[n] * (0.995 + Math.random() * 0.01);
    o.type = 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022 * volume, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(mestre); o.start(t); o.stop(t + 0.1);
  }
  // abrir/fechar janela (configurações, live): duas notinhas de vidro, baixinhas e curtas, subindo ao abrir e descendo ao fechar;
  // cada vez de uma altura diferente, para não cansar (antes era um acorde de três notas, longo e alto)
  const NOTAS_VIDRO = [659, 740, 784, 880, 988];
  let ultimoVidro = -1;
  function vidro(c, volume, sobe) {
    let n = Math.floor(Math.random() * NOTAS_VIDRO.length);
    if (n === ultimoVidro) n = (n + 1) % NOTAS_VIDRO.length;
    ultimoVidro = n;
    const a = NOTAS_VIDRO[n], b = a * 1.335; // quarta acima
    for (const [f, d] of sobe ? [[a, 0], [b, 0.045]] : [[b, 0], [a, 0.045]]) {
      const t = c.currentTime + 0.01 + d, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * (0.996 + Math.random() * 0.008), t);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.02 * volume, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g).connect(mestre); o.start(t); o.stop(t + 0.12);
    }
  }
  function plop(c, volume) {
    const t = c.currentTime + 0.02, o = c.createOscillator(), g1 = c.createGain();
    const f = 520 + Math.random() * 260;
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.06);
    g1.gain.setValueAtTime(0, t); g1.gain.linearRampToValueAtTime(0.09 * volume, t + 0.004); g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g1).connect(mestre); o.start(t); o.stop(t + 0.1);
    if (!estalos) criarEstalos(c);
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g2 = c.createGain();
    s.buffer = estalos[Math.floor(Math.random() * estalos.length)]; s.playbackRate.value = 1.4;
    fl.type = 'highpass'; fl.frequency.value = 2500; g2.gain.value = 0.02 * volume;
    s.connect(fl).connect(g2).connect(mestre); s.start(t);
  }
  /** Estouro de bolha de sabão: estalinho seco da película, um "blip" que sobe de tom (como bolha de verdade)
   *  e um brilho agudo bem baixinho. Cada estouro sai um pouco diferente. */
  function pop(c, volume) {
    const t = c.currentTime + 0.01, k = 0.85 + Math.random() * 0.3;
    // película: ruído curtinho e agudo
    if (!estalos) criarEstalos(c);
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), gs = c.createGain();
    s.buffer = estalos[Math.floor(Math.random() * estalos.length)]; s.playbackRate.value = 1.6 * k;
    bp.type = 'bandpass'; bp.frequency.value = 4200 * k; bp.Q.value = 1.2;
    gs.gain.setValueAtTime(0.11 * volume, t); gs.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    s.connect(bp).connect(gs).connect(mestre); s.start(t); s.stop(t + 0.03);
    // corpo: blip que sobe de tom e some rápido
    const o = c.createOscillator(), go = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(420 * k, t); o.frequency.exponentialRampToValueAtTime(1350 * k, t + 0.035);
    go.gain.setValueAtTime(0, t); go.gain.linearRampToValueAtTime(0.13 * volume, t + 0.003); go.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    o.connect(go).connect(mestre); o.start(t); o.stop(t + 0.09);
    // brilho: um tilintar agudo, baixinho, logo depois
    const b = c.createOscillator(), gb = c.createGain(), tb = t + 0.012;
    b.type = 'sine'; b.frequency.setValueAtTime(2900 * k, tb); b.frequency.exponentialRampToValueAtTime(3600 * k, tb + 0.05);
    gb.gain.setValueAtTime(0, tb); gb.gain.linearRampToValueAtTime(0.018 * volume, tb + 0.004); gb.gain.exponentialRampToValueAtTime(0.0001, tb + 0.09);
    b.connect(gb).connect(mestre); b.start(tb); b.stop(tb + 0.1);
  }
  const SONS = {
    bolha: [],
    estouro: [],
    aba: [],
    tecla: [],
    apagar: [],
    entrar: [[659, 0, 0.16], [880, 0.09, 0.22]],
    trocar: [[740, 0, 0.12], [988, 0.07, 0.18]],
    sair: [[880, 0, 0.16], [587, 0.09, 0.24]],
    chegou: [[784, 0, 0.12], [1047, 0.06, 0.16]],
    saiu: [[740, 0, 0.12], [554, 0.06, 0.16]],
    live: [[523, 0, 0.14], [659, 0.08, 0.14], [784, 0.16, 0.24]],
    liveFim: [[784, 0, 0.12], [659, 0.08, 0.12], [523, 0.16, 0.22]],
    chamando: [[440, 0, 0.35], [480, 0, 0.35]], // toque de espera (dois tons juntos, como o de telefone), baixinho
    mudo: [[440, 0, 0.09]],
    ligado: [[660, 0, 0.09]],
    msg: [[1175, 0, 0.07], [1568, 0.05, 0.1]],
    cutucada: [[233, 0, 0.07], [196, 0.07, 0.07], [233, 0.14, 0.07], [196, 0.21, 0.07], [294, 0.3, 0.16]],
    pttOn: [[740, 0, 0.045], [988, 0.035, 0.05]],
    pttOff: [[988, 0, 0.045], [740, 0.035, 0.05]],
    chamada: [[880, 0, 0.18], [1319, 0.2, 0.18], [880, 0.4, 0.18], [1319, 0.6, 0.3]],
    abrir: [[1047, 0, 0.32], [1319, 0.05, 0.34], [1568, 0.1, 0.42]],   // vidro subindo (bem baixinho)
    fechar: [[1568, 0, 0.3], [1319, 0.05, 0.32], [1047, 0.1, 0.4]],
    pegar: [[1175, 0, 0.05]],                      // cartão do início levantando
    soltar: [[880, 0, 0.06], [1319, 0.04, 0.12]],  // e assentando (vidro baixinho)   // e descendo
  };
  // Pacotes de sons: as mesmas melodias, com outro timbre. "porEvento" deixa escolher um pacote para cada som.
  const PACOTES = {
    aero: { onda: null, f: 1, d: 1 },               // o de sempre
    recado: { onda: 'triangle', f: 0.9, d: 1.25 },     // mais redondo e saltitante
    console: { onda: 'sine', f: 1.6, d: 0.45, v: 0.8 }, // cliques curtos e macios
    // sinos: uma oitava acima (antes eram duas: 2 a 3 kHz puros cansavam e chiavam em fone e caixinha), com um brilho
    // baixinho na oitava de cima e um eco curto e fraco (antes o eco e as notas longas se amontoavam)
    // ataque mais lento (30 ms): seno agudo que liga em 12 ms dá um "tic" em cada nota, e com o eco e o brilho eram
    // três tics por nota, o que soava como estalo; o brilho também ficou mais baixo
    cristal: { onda: 'sine', f: 1.5, d: 1.6, eco: true, brilho: true, v: 0.5, ataque: 0.03 },
    bolhas: { plop: true },                         // tudo vira "plop"
  };
  let pacote = 'aero', porEvento = {};
  const tocando = new Map(); // nome do som -> notas ainda tocando
  function definirPacote(p, mapa) { pacote = PACOTES[p] ? p : 'aero'; porEvento = mapa && typeof mapa === 'object' ? mapa : {}; }
  /** volume 0..1 */
  function tocar(nome, volume = 0.6, forcarPacote = null) {
    const notas = SONS[nome];
    if (!notas || volume <= 0) return;
    try {
      const c = contexto();
      if (nome === 'tecla' || nome === 'apagar') { tecla(c, volume, nome === 'apagar'); return; }
      if (nome === 'bolha') { plop(c, volume); return; }
      if (nome === 'estouro') { pop(c, volume); return; }
      if (nome === 'aba') { aba(c, volume); return; }
      if (nome === 'abrir' || nome === 'fechar') { vidro(c, volume, nome === 'abrir'); return; }
      const pk = PACOTES[forcarPacote || porEvento[nome] || pacote] || PACOTES.aero;
      if (pk.plop) { notas.forEach(([, ini], i) => setTimeout(() => plop(c, volume * 1.6), ini * 1000 + i * 30)); return; }
      const onda = pk.onda || (nome === 'chamada' || nome === 'cutucada' ? 'triangle' : 'sine');
      // o mesmo som de novo antes de acabar (mutar e desmutar rápido): o anterior some em 15 ms em vez de empilhar e estourar
      const chave = nome === 'ligado' ? 'mudo' : nome; // mutar e desmutar cortam um ao outro
      // (cancelAndHoldAtTime segura o volume exato daquele instante; ler .value pegava um valor velho e o volume pulava: estalo)
      for (const v of tocando.get(chave) || []) {
        try {
          const a = c.currentTime + 0.005, gg = v.g.gain;
          // ainda não começou (eco, brilho, notas de depois): não toca, nem um pedaço
          if (v.t >= a) { gg.cancelScheduledValues(0); gg.setValueAtTime(0, 0); v.o.stop(v.t); continue; }
          if (gg.cancelAndHoldAtTime) gg.cancelAndHoldAtTime(a); else { gg.cancelScheduledValues(a); gg.setValueAtTime(gg.value, a); }
          gg.linearRampToValueAtTime(0, a + 0.025); v.o.stop(a + 0.03);
        } catch {}
      }
      const vozes = [];
      tocando.set(chave, vozes);
      for (const [f, ini, dur] of notas) {
        const at = pk.ataque || 0.012;
        vozes.push(nota(c, f * pk.f, ini, dur * pk.d, 0.18 * volume * (pk.v || 1) * (nome === 'abrir' || nome === 'fechar' ? 0.35 : nome === 'pttOn' || nome === 'pttOff' ? 0.4 : 1), onda, at));
        if (pk.brilho) vozes.push(nota(c, f * pk.f * 2, ini + 0.01, dur * pk.d * 0.5, 0.18 * volume * pk.v * 0.08, 'sine', at * 1.5));
        if (pk.eco) vozes.push(nota(c, f * pk.f, ini + 0.14, dur * pk.d * 0.8, 0.18 * volume * (pk.v || 1) * 0.25, onda, at * 1.5));
      }
    } catch {}
  }
  function definirSaida(id) { saida = id || ''; ctx?.setSinkId?.(saida).catch(() => {}); }

  // ------------------------------------------------------------ bolhas de luz do fundo
  // Medido no WebView2 (15/11): qualquer coisa animando a 60 qps custa ~6% de um núcleo; bolhas como
  // elementos com degradê eram redesenhadas inteiras a cada passo. Então elas são desenhadas num canvas só,
  // em meia resolução (são borradas, não perde nada), a 6 quadros por segundo: deriva bem leve, ~1% de um núcleo.
  // Com o mouse mexendo, passa para 60 qps só enquanto a bolha perto dele se afasta. Clicar numa bolha no
  // fundo estoura ela e outra nasce em outro lugar. Cada vez que o app abre, nascem em lugares e tamanhos novos.
  const tela = novo('canvas', 'bolhas-cv');
  tela.setAttribute('aria-hidden', 'true');
  document.body.prepend(tela);
  const g = tela.getContext('2d');
  const ESCALA = 1;
  const TIPOS = ['brilho', 'brilho', 'brilho', 'cor1', 'cor2'];
  const sorteio = (a, b) => a + Math.random() * (b - a);
  const lista = []; // { x, y (centro, fração da janela), r (px), desenho, deriva, empurrão, estado }
  let cores = { brilho: [255, 255, 255, 0.85], cor1: [27, 139, 224, 1], cor2: [70, 181, 42, 1] };
  function nascer(b, longe) {
    for (let tentativa = 0; tentativa < 12; tentativa++) { // longe das outras, para não amontoar
      b.r = Math.round(sorteio(55, 230));
      b.x = sorteio(-0.05, 1.05); b.y = sorteio(-0.08, 1.08);
      const perto = lista.some((o) => o !== b && o.r && Math.hypot((o.x - b.x) * innerWidth, (o.y - b.y) * innerHeight) < (o.r + b.r) * 0.8);
      if (!perto && (!longe || Math.hypot((b.x - longe.x) * innerWidth, (b.y - longe.y) * innerHeight) > 260)) break;
    }
    // cada uma com o seu desenho: brilho em outro ponto, borda mais ou menos suave, às vezes anel de sabão
    b.tipo = TIPOS[Math.floor(Math.random() * TIPOS.length)];
    b.anel = Math.random() < 0.15;
    b.hx = sorteio(0.24, 0.46); b.hy = sorteio(0.18, 0.40); b.fim = sorteio(0.56, 0.72);
    b.vidro = b.tipo === 'brilho' && !b.anel; // as claras viram bolhas de vidro; as coloridas ficam como luz desfocada, lá atrás
    b.giro = sorteio(0, 6.3);
    b.aro = sorteio(0.6, 1.5); b.reflexo = sorteio(0.75, 1.25); b.desfoque = Math.random() < 0.3 ? sorteio(1.5, 3.5) : 0;
    b.op = b.vidro ? sorteio(0.38, 0.6) * (b.desfoque ? 0.75 : 1) : sorteio(0.12, 0.26);
    b.ax = sorteio(10, 26); b.ay = sorteio(8, 22); b.px = sorteio(50, 110); b.py = sorteio(60, 120); b.fx = sorteio(0, 6.3); b.fy = sorteio(0, 6.3);
    b.sx = b.sy = b.tx = b.ty = 0; b.dx = b.dy = 0;
    b.estouro = 0; b.nasceu = semMovimento() ? 0 : performance.now(); // parado (modo calmo) desenha com o relógio em 0: a bolha que nasce já vem inteira
    b.sprite = null;
  }
  for (let i = 0; i < 6; i++) { const b = {}; lista.push(b); nascer(b); b.nasceu = 0; }

  // as cores vêm do tema (variáveis do CSS); o canvas não entende color-mix, então lê os valores prontos
  function lerCores() {
    const cs = getComputedStyle(document.documentElement);
    const rgba = (v) => {
      g.fillStyle = '#000'; g.fillStyle = v.trim() || '#fff';
      const s = g.fillStyle;
      if (s.startsWith('#')) return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1];
      const n = s.match(/[\d.]+/g).map(Number);
      return [n[0], n[1], n[2], n[3] ?? 1];
    };
    cores = { brilho: rgba(cs.getPropertyValue('--brilho')), cor1: rgba(cs.getPropertyValue('--bolha-cor1')), cor2: rgba(cs.getPropertyValue('--bolha-cor2')), forca: Number(cs.getPropertyValue('--bolha-forca')) || 1 };
    for (const b of lista) b.sprite = null;
  }

  // Bolha de vidro, desenhada uma vez por bolha (depois só é movida): borda clara, película furta-cor fininha,
  // reflexo grande em cima, pontinho de luz e o reflexo de baixo.
  function vidro(b) {
    const R = b.r, k = Math.min(2, devicePixelRatio || 1), lado = Math.ceil((R * 2 + 4) * k);
    const c = document.createElement('canvas'); c.width = c.height = lado;
    const x = c.getContext('2d'); x.scale(k, k);
    const m = R + 2, branco = cores.brilho;
    // corpo: quase transparente no meio, mais claro na borda (como vidro visto de lado)
    let gr = x.createRadialGradient(m, m, R * 0.2, m, m, R);
    gr.addColorStop(0, cor(branco, 0.02)); gr.addColorStop(0.72, cor(branco, 0.06)); gr.addColorStop(0.93, cor(branco, 0.22)); gr.addColorStop(1, cor(branco, 0.05));
    x.fillStyle = gr; x.beginPath(); x.arc(m, m, R, 0, Math.PI * 2); x.fill();
    // película furta-cor na borda
    if (x.createConicGradient) {
      const cg = x.createConicGradient(b.giro, m, m);
      [[0, '255,140,200'], [0.2, '255,230,140'], [0.4, '140,240,220'], [0.6, '140,180,255'], [0.8, '210,150,255'], [1, '255,140,200']]
        .forEach(([p, rgb]) => cg.addColorStop(p, `rgba(${rgb},${(0.16 * branco[3]).toFixed(3)})`)); // perolado bem de leve
      x.lineWidth = Math.max(1, R * 0.03 * (b.aro || 1)); x.strokeStyle = cg; x.filter = 'blur(1px)';
      x.beginPath(); x.arc(m, m, R * 0.955, 0, Math.PI * 2); x.stroke(); x.filter = 'none';
    }
    // contorno fino
    x.lineWidth = 1; x.strokeStyle = cor(branco, 0.32); x.beginPath(); x.arc(m, m, R - 0.5, 0, Math.PI * 2); x.stroke();
    // reflexo grande em cima, inclinado
    const rf = R * 0.36 * (b.reflexo || 1);
    x.save(); x.translate(m - R * 0.34, m - R * 0.4); x.rotate(-0.6 + (b.giro - 3) * 0.06); x.scale(1, 0.55);
    gr = x.createRadialGradient(0, 0, 0, 0, 0, rf);
    gr.addColorStop(0, cor(branco, 0.75)); gr.addColorStop(0.55, cor(branco, 0.28)); gr.addColorStop(1, cor(branco, 0));
    x.fillStyle = gr; x.beginPath(); x.arc(0, 0, rf, 0, Math.PI * 2); x.fill(); x.restore();
    // pontinho de luz
    gr = x.createRadialGradient(m - R * 0.56, m - R * 0.12, 0, m - R * 0.56, m - R * 0.12, R * 0.07);
    gr.addColorStop(0, cor(branco, 0.9)); gr.addColorStop(1, cor(branco, 0));
    x.fillStyle = gr; x.fillRect(0, 0, m * 2, m * 2);
    // reflexo de baixo (a luz que atravessa a bolha)
    x.lineCap = 'round'; x.lineWidth = Math.max(2, R * 0.07); x.strokeStyle = cor(branco, 0.38); x.filter = `blur(${Math.max(1, R * 0.025).toFixed(1)}px)`;
    x.beginPath(); x.arc(m, m, R * 0.8, 0.25, 1.25); x.stroke(); x.filter = 'none';
    if (!b.desfoque) return c;
    // bolha "lá longe": a mesma, desfocada
    const d = document.createElement('canvas'); d.width = d.height = lado;
    const y = d.getContext('2d'); y.filter = `blur(${(b.desfoque * k).toFixed(1)}px)`; y.drawImage(c, 0, 0);
    return d;
  }
  const cor = ([r, gg, bb, a], alfa) => `rgba(${r},${gg},${bb},${(a * alfa).toFixed(3)})`;

  function desenhar(agora) {
    const w = Math.ceil(innerWidth * ESCALA), h = Math.ceil(innerHeight * ESCALA);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; }
    g.setTransform(ESCALA, 0, 0, ESCALA, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    const t = agora / 1000;
    for (const b of lista) {
      let escala = 1, alfa = b.op, achata = 0;
      if (b.estouro) {
        // estouro de bolha de sabão: a película estica e achata por um instante e some de uma vez
        const dt = agora - b.estouro;
        if (dt < TREME) { const s = Math.sin((dt / TREME) * Math.PI); escala = 1 + 0.045 * s; achata = 0.07 * s; }
        else alfa = 0;
      } else if (b.nasceu) {
        const p = Math.min(1, (agora - b.nasceu) / 900);
        escala = 0.82 + 0.18 * (1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2); // cresce e assenta (easeOutBack)
        alfa *= Math.min(1, (agora - b.nasceu) / 1400);
      }
      if (b.estouro) estouro(b, agora);
      if (alfa <= 0.002) continue;
      b.dx = b.ax * Math.sin((2 * Math.PI * t) / b.px + b.fx) + b.sx;
      b.dy = b.ay * Math.sin((2 * Math.PI * t) / b.py + b.fy) + b.sy;
      const cx = b.x * innerWidth + b.dx, cy = b.y * innerHeight + b.dy, r = b.r * escala;
      const base = b.tipo === 'cor1' ? cores.cor1 : b.tipo === 'cor2' ? cores.cor2 : cores.brilho;
      const forca = b.tipo === 'brilho' ? 1 : 0.38 * (cores.forca || 1); // no Aqua as coloridas aparecem mais
      g.save();
      g.globalAlpha = alfa;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
      const hx = cx - r + 2 * r * b.hx, hy = cy - r + 2 * r * b.hy;
      if (b.vidro) {
        b.sprite ||= vidro(b);
        g.restore(); g.save(); g.globalAlpha = alfa; // sem recorte: a borda inteira aparece
        const lx = (b.r * 2 + 4) * escala * (1 + achata), ly = (b.r * 2 + 4) * escala * (1 - achata * 0.7);
        g.drawImage(b.sprite, cx - lx / 2, cy - ly / 2, lx, ly);
      } else if (b.anel) {
        const brilho = g.createRadialGradient(hx, hy, 0, hx, hy, r * 0.62);
        brilho.addColorStop(0, cor(cores.brilho, 0.7)); brilho.addColorStop(0.36, cor(cores.brilho, 0));
        g.fillStyle = brilho; g.fillRect(cx - r, cy - r, r * 2, r * 2);
        const anel = g.createRadialGradient(cx, cy, 0, cx, cy, r * 1.0);
        anel.addColorStop(0.8, cor(base, 0)); anel.addColorStop(0.92, cor(base, 0.22 * forca)); anel.addColorStop(1, cor(base, 0));
        g.fillStyle = anel; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      } else {
        const gr = g.createRadialGradient(hx, hy, 0, hx, hy, r * 2 * b.fim * 1.15);
        gr.addColorStop(0, cor(base, forca)); gr.addColorStop(1, cor(base, 0));
        g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      g.restore();
    }
  }

  // o que sobra do estouro: um anel furta-cor que abre e some, um clarão rápido no meio,
  // pedacinhos da película que voam girando e gotinhas que caem com um pouco de peso
  const TREME = 70, ESTOURO = 560;
  const sai = (q) => 1 - (1 - q) ** 3;
  function estouro(b, agora) {
    const dt = agora - b.estouro;
    if (dt < TREME || dt > ESTOURO) return;
    const cx = b.x * innerWidth + b.dx, cy = b.y * innerHeight + b.dy, R = b.r;
    const q = Math.min(1, (dt - TREME) / ((ESTOURO - TREME) * (b.jeito === 'suave' ? 1 : 0.85)));
    const F = b.forca || 1, J = b.jeito || 'classico';
    const luz = [255, 255, 255, Math.max(cores.brilho[3], 0.6) * Math.min(1, F)]; // o estouro aparece em qualquer tema (no escuro o brilho do tema é bem apagado)
    const qa = Math.min(1, q * (J === 'suave' ? 1.6 : 2.6));
    if (qa < 1 && J !== 'respingo') {
      // anel: branco por dentro, colorido por fora
      const ra = R * (1 + (J === 'suave' ? 0.14 : 0.3) * F * sai(qa));
      g.lineWidth = 3 * (1 - qa) + 0.5; g.strokeStyle = cor(luz, 0.9 * (1 - qa));
      g.beginPath(); g.arc(cx, cy, ra, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.2 * (1 - qa) + 0.3; g.strokeStyle = `hsla(${(b.giro * 57 + qa * 140) % 360}, 90%, 78%, ${(0.45 * (1 - qa)).toFixed(3)})`;
      g.beginPath(); g.arc(cx, cy, ra + 2.5, 0, Math.PI * 2); g.stroke();
    }
    const qf = Math.min(1, q * 5);
    if (qf < 1 && J !== 'suave') { // clarão
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8);
      gr.addColorStop(0, cor(luz, 0.32 * (1 - qf))); gr.addColorStop(1, cor(luz, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.8, 0, Math.PI * 2); g.fill();
    }
    g.lineCap = 'round';
    if (J === 'faisca') for (const c of b.cacos) { // estrelinhas que saem girando
      const d = R * (0.6 + c.v * 1.8 * sai(q)), x = cx + Math.cos(c.a) * d, y = cy + Math.sin(c.a) * d, s = 5 * F * (1 - q);
      g.save(); g.translate(x, y); g.rotate(q * c.giro); g.strokeStyle = cor(luz, 0.9 * (1 - q)); g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.restore();
    }
    if (J === 'classico') for (const c of b.cacos) { // pedacinhos da película
      const d = R * (0.98 + c.v * sai(q)), x = cx + Math.cos(c.a) * d, y = cy + Math.sin(c.a) * d + 10 * q * q;
      g.save(); g.translate(x, y); g.rotate(c.a + Math.PI / 2 + q * c.giro);
      g.lineWidth = 2.4 * (1 - q) + 0.5; g.strokeStyle = `hsla(${c.h}, 95%, 82%, ${(0.9 * (1 - q)).toFixed(3)})`;
      g.beginPath(); g.arc(0, 0, c.t, -0.5, 0.5); g.stroke(); g.restore();
    }
    if (J !== 'faisca') for (const o of (J === 'suave' ? b.gotas.slice(0, 3) : b.gotas)) { // gotinhas
      const peso = J === 'respingo' ? 70 : 34;
      const d = R * (0.95 + o.v * F * sai(q)), x = cx + Math.cos(o.a) * d, y = cy + Math.sin(o.a) * d + peso * q * q * o.p, rr = o.t * (J === 'suave' ? 0.7 : 1) * (1 - q * 0.7);
      g.fillStyle = cor(luz, 0.42 * (1 - q)); g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
      g.fillStyle = cor(luz, 0.85 * (1 - q)); g.beginPath(); g.arc(x - rr * 0.3, y - rr * 0.35, rr * 0.38, 0, Math.PI * 2); g.fill();
    }
  }



  // empurrão do mouse: só a bolha perto dele se afasta, de leve
  let fundoMexe = true, mx = -9999, my = -9999, ultimoMouse = 0, relogio = null, quadro = null;
  const ALCANCE = 50, EMPURRAO = 9; // bem de leve
  function empurrar(rapido) {
    let mexendo = false;
    for (const b of lista) {
      const cx = b.x * innerWidth, cy = b.y * innerHeight;
      const d = Math.hypot(mx - cx, my - cy) || 1;
      const f = Math.max(0, 1 - (d - b.r * 0.6) / (b.r * 0.4 + ALCANCE));
      b.tx = f ? ((cx - mx) / d) * EMPURRAO * f : 0; b.ty = f ? ((cy - my) / d) * EMPURRAO * f : 0;
      if (rapido) { b.sx += (b.tx - b.sx) * 0.035; b.sy += (b.ty - b.sy) * 0.035; } else { b.sx = b.tx; b.sy = b.ty; }
      if (Math.abs(b.tx - b.sx) > 0.3 || Math.abs(b.ty - b.sy) > 0.3) mexendo = true;
    }
    return mexendo;
  }
  const parar = () => { clearTimeout(relogio); cancelAnimationFrame(quadro); relogio = quadro = null; };
  function seguir() {
    parar();
    const agora = performance.now();
    if (document.hidden || document.documentElement.classList.contains('com-ceu') || document.documentElement.classList.contains('sem-bolhas')) return; // com o céu ou um cenário, as bolhas não existem
    if (!fundoMexe || semMovimento()) { desenhar(0); return; } // paradas: um quadro só
    const rapido = agora - ultimoMouse < 1200;
    const mexendo = empurrar(rapido);
    const efeito = lista.some((b) => (b.estouro && agora - b.estouro < ESTOURO + 20) || (b.nasceu && agora - b.nasceu < 1450));
    desenhar(agora);
    if (mexendo || efeito) quadro = requestAnimationFrame(seguir); // mouse andando longe das bolhas: não precisa de 60 qps
    else relogio = setTimeout(seguir, 167); // ~6 qps: a deriva é lenta, fica lisa assim
  }
  addEventListener('mousemove', (e) => {
    if (!fundoMexe || semMovimento()) return;
    mx = e.clientX; my = e.clientY;
    const estava = performance.now() - ultimoMouse < 1200;
    ultimoMouse = performance.now();
    // chegou perto de uma bolha: reage na hora (sem esperar o próximo passo lento)
    if (!estava || (!quadro && lista.some((o) => Math.hypot(mx - o.x * innerWidth, my - o.y * innerHeight) < o.r + ALCANCE))) seguir();
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { mx = my = -9999; });
  document.addEventListener('visibilitychange', seguir);
  addEventListener('resize', () => desenhar(performance.now()));

  // clicar no fundo, em cima de uma bolha: ela estoura e nasce outra em outro lugar
  let aoEstourar = null;
  document.addEventListener('mousedown', (e) => {
    if (!fundoMexe || semMovimento() || e.button !== 0 || document.documentElement.classList.contains('com-ceu') || document.documentElement.classList.contains('sem-bolhas')) return; // com o céu, as bolhas não existem
    const alvo = e.target;
    const fundoInicio = alvo.id === 'tela-inicio' || /(^| )ini-/.test(alvo.className || ''); // a tela inicial é transparente: o clique nela é no fundo
    if (alvo !== document.body && alvo !== document.documentElement && alvo !== tela && !alvo.classList?.contains('app') && !fundoInicio) return; // só no fundo
    const b = lista.find((o) => !o.estouro && Math.hypot(e.clientX - o.x * innerWidth - o.dx, e.clientY - o.y * innerHeight - o.dy) < o.r * 0.85);
    if (!b) return;
    b.estouro = performance.now();
    const pequena = b.r < 110, sorte = Math.random();
    b.jeito = pequena ? (sorte < 0.4 ? 'suave' : sorte < 0.7 ? 'faisca' : sorte < 0.85 ? 'classico' : 'respingo')
      : (sorte < 0.4 ? 'classico' : sorte < 0.7 ? 'respingo' : sorte < 0.85 ? 'faisca' : 'suave');
    b.forca = sorteio(0.6, 1.2) * (pequena ? 0.85 : 1);
    const giro = Math.random() * 6.3, ng = (b.jeito === 'respingo' ? 12 : 7) + Math.floor(Math.random() * 6), nc = 5 + Math.floor(Math.random() * 3);
    b.gotas = Array.from({ length: ng }, (_, i) => ({ a: giro + (i / ng) * Math.PI * 2 + sorteio(-0.25, 0.25), v: sorteio(0.18, 0.55), t: sorteio(1.4, 3), p: sorteio(0.5, 1.3) }));
    b.cacos = Array.from({ length: nc }, (_, i) => ({ a: giro + 0.4 + (i / nc) * Math.PI * 2 + sorteio(-0.3, 0.3), v: sorteio(0.12, 0.4), t: sorteio(5, 11), giro: sorteio(-3, 3), h: Math.floor(sorteio(0, 360)) }));
    aoEstourar?.();
    setTimeout(() => { const antiga = { x: b.x, y: b.y }; nascer(b, antiga); seguir(); }, ESTOURO + sorteio(1500, 6000)); // outra nasce depois de um tempo aleatório
    seguir();
  });
  function definirFundo(m, somAoEstourar) {
    fundoMexe = m !== 'parado';
    if (somAoEstourar) aoEstourar = somAoEstourar;
    document.documentElement.classList.toggle('fundo-parado', !fundoMexe);
    lerCores(); // o tema pode ter mudado
    if (!fundoMexe) for (const b of lista) { b.sx = b.sy = 0; }
    seguir();
  }

  // granulado finíssimo por cima do fundo: some com as "listras" que o degradê faz em telas de 8 bits
  {
    // a força vai na própria textura (opacity no CSS obrigava a refazer a camada a cada quadro das bolhas)
    const textura = (forca) => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), d = g.createImageData(128, 128);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.round((2 + Math.random() * 3) * forca); }
      g.putImageData(d, 0, 0);
      return `url(${c.toDataURL('image/png')})`;
    };
    document.documentElement.style.setProperty('--granulado', textura(0.55));
    document.documentElement.style.setProperty('--granulado-escuro', textura(0.3));
  }

  // efeitos das bolinhas de status (e da versão nova): só quando algo muda (UI.pulsar), nunca sozinhos de tempos em tempos
  function pulsar() {
    if (document.hidden || semMovimento()) return;
    const raiz = document.documentElement;
    raiz.classList.add('anima');
    clearTimeout(pulsar.t);
    pulsar.t = setTimeout(() => raiz.classList.remove('anima'), 2600);
  }

  // ao abrir um diálogo, o navegador foca o primeiro botão e desenha o contorno de foco nele:
  // tira o foco de botões (campos de texto continuam focados)
  const abrirModal = HTMLDialogElement.prototype.showModal;
  // a janela cresce a partir do botão que a abriu (o último clique, se foi há pouco) e fecha voltando para ele
  let ultimoClique = null;
  document.addEventListener('pointerdown', (e) => { ultimoClique = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  function origemDoClique(dlg) {
    const c = ultimoClique, d = (dlg.matches('.dlg-config.janela') && dlg.querySelector(':scope > .config')) || dlg;
    if (!c || performance.now() - c.t > 900) { for (const v of ['--ox', '--oy', '--de', '--dy']) d.style.removeProperty(v); return; }
    const r = d.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
    const x0 = r.left + r.width / 2 - w / 2, y0 = r.top + r.height / 2 - h / 2;
    d.style.setProperty('--ox', Math.round(c.x - x0) + 'px'); d.style.setProperty('--oy', Math.round(c.y - y0) + 'px');
    d.style.setProperty('--de', d.classList.contains('dlg-config') ? '.86' : '.5'); d.style.setProperty('--dy', '0px');
  }
  // a bolha de vidro do pé da janela nasce cada vez num ponto (canto direito, esquerdo ou no meio), nunca o mesmo seguido
  const BOLHAS = [[100, -1], [0, 1], [70, -1], [30, 1], [86, -1], [14, 1]];
  function sortearBolha(d) {
    if (!d.matches('dialog:not(.dlg-config):not(.dlg-ligacao)')) return;
    let i; do i = Math.floor(Math.random() * BOLHAS.length); while (i === d._bolha);
    d._bolha = i; d.style.setProperty('--b-ax', BOLHAS[i][0] + '%'); d.style.setProperty('--b-sx', BOLHAS[i][1]);
  }
  HTMLDialogElement.prototype.showModal = function () {
    if (!this.open) sortearBolha(this);
    abrirModal.call(this);
    origemDoClique(this);
    if (document.activeElement?.tagName === 'BUTTON' && this.contains(document.activeElement)) document.activeElement.blur();
  };

  // Texto cortado com "…": ao passar o mouse, ele anda até o fim para dar para ler (e volta ao sair).
  // Só enquanto o mouse está em cima: nada fica animando parado.
  const CORTADOS = '#cv-estado-txt, .atv-jogo .txt b, .atv-linha .txt b, #cv-sala, .eu-texto b, .eu-texto small, .pessoa .nome, .pessoa .onde, .conv-item .nome, .conv-item .ultima, .cv-texto small, .grupo-txt b, .sala-cab .nome, .membro .nome, .sala-membros span.n, .dm-cab .sub';
  document.addEventListener('mouseover', (e) => {
    // nos cartões de jogo, passar o mouse em qualquer parte do cartão já faz o nome andar
    const area = e.target.closest?.(CORTADOS) || e.target.closest?.('.atv-jogo, .atv-linha');
    const t = area?.matches(CORTADOS) ? area : area?.querySelector('.txt b');
    if (!t || t._rolando || t.scrollWidth <= t.clientWidth + 1 || semMovimento() || performance.now() < (t._pausa || 0)) return;
    t._rolando = true;
    t.style.textOverflow = 'clip';
    const max = t.scrollWidth - t.clientWidth;
    const dur = Math.max(800, max * 28); // ~35 px por segundo
    let ini = null, quadro;
    const passo = (agora) => {
      ini ??= agora + 500; // espera meio segundo antes de andar
      const p = Math.min(1, Math.max(0, (agora - ini) / dur));
      t.scrollLeft = max * (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    area.addEventListener('mouseleave', () => {
      cancelAnimationFrame(quadro);
      // volta deslizando e só anda de novo depois de um tempinho (passar o mouse de raspão não fica recomeçando)
      const de = t.scrollLeft, t0 = performance.now();
      const volta = (agora) => { const p = Math.min(1, (agora - t0) / 250); t.scrollLeft = de * (1 - p); if (p < 1) requestAnimationFrame(volta); else { t.style.textOverflow = ''; t._rolando = false; } };
      requestAnimationFrame(volta);
      t._pausa = performance.now() + 900;
    }, { once: true });
  });

  return { SUAVE, MOLA, animar, sair, semMovimento, abrirMenu, fecharMenu, posItem: () => posItem, esconderDica, dicaRapida, tocar, definirSaida, definirFundo, definirTecla, definirPacote, pulsar };
})();

// ------------------------------------------------------------ diálogos: fechar também anima
// Antes só abrir tinha efeito; fechar (Esc, X, Cancelar, clique fora) sumia seco.
(() => {
  const P = HTMLDialogElement.prototype;
  const fechar = P.close, abrirModal = P.showModal, abrir = P.show;
  P.close = function (valor) {
    if (!this.open || this._fechando) return;
    if (UI.semMovimento()) { fechar.call(this, valor); return; }
    this._fechando = true;
    this.classList.add('fechando');
    this._tFecha = setTimeout(() => { this.classList.remove('fechando'); this._fechando = false; fechar.call(this, valor); }, 150);
  };
  // reabriu durante a animação de fechar: cancela o fechamento
  const reabrir = (orig) => function () {
    if (this._fechando) { clearTimeout(this._tFecha); this.classList.remove('fechando'); this._fechando = false; if (this.open) return; }
    // o valor da última vez ficava: fechar com Esc depois de um "ok" valia como ok (a prévia da live começava a transmitir)
    if (!this.open) this.returnValue = '';
    return orig.call(this);
  };
  P.showModal = reabrir(abrirModal);
  P.show = reabrir(abrir);
  // Esc: deixa os outros tratarem primeiro; se ninguém impediu, fecha com animação
  document.addEventListener('cancel', (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDialogElement)) return;
    d.addEventListener('cancel', (ev) => { if (!ev.defaultPrevented) { ev.preventDefault(); d.close(); } }, { once: true });
  }, true);
  // botões de formulário "method=dialog" (Cancelar, OK, X)
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (e.defaultPrevented || f.method !== 'dialog') return;
    const d = f.closest('dialog');
    if (!d) return;
    e.preventDefault();
    d.close(e.submitter?.value ?? '');
  });
})();

/** Some com a animação curta de fechar; `remover` tira do documento no fim (senão só esconde). */
function someAnimado(e, remover = false) {
  if (!e || e.classList.contains('oculto') || e._sumindo) return;
  const fim = () => { if (!e._sumindo && !UI.semMovimento() && e.isConnected) return; e._sumindo = false; e.classList.remove('fechando'); if (remover) e.remove(); else e.classList.add('oculto'); };
  if (UI.semMovimento() || !e.isConnected) { fim(); return; }
  e._sumindo = true;
  e.classList.add('fechando');
  e._tSome = setTimeout(fim, 140);
}
/** Reabriu enquanto sumia: cancela o sumiço. */
function cancelarSumico(e) { if (e?._sumindo) { clearTimeout(e._tSome); e._sumindo = false; e.classList.remove('fechando'); } }

// Fechar: o X dá um quarto de volta antes de fechar (o clique de verdade vai logo depois da animação).
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.fechar');
  if (!b || b._girou || UI.semMovimento()) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const s = b.querySelector('svg');
  s?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(90deg)' }], { duration: 160, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => { b._girou = true; b.click(); b._girou = false; s?.getAnimations().forEach((a) => a.cancel()); }, 160);
}, true);
