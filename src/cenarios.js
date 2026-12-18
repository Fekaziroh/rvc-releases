'use strict';
// Fundos "cenário" e a luz que segue o mouse.
// - Colina: o céu de dia do fundo Céu e uma colina com relevo, grama, luz e névoa (desenho nosso, no clima do
//   papel de parede do Windows XP). Desenhada uma vez pela placa de vídeo.
// - Onda: faixas de luz lisas, na cor do mês. Anima devagar (20 qps, resolução cheia) e para escondido,
//   no modo calmo ou com "Fundo mexendo" desligado.
// - Rastro do mouse: bolhinhas e brilhos atrás dos painéis; só anima enquanto o mouse mexe.

const CenarioFundo = (() => {
  let cv = null, tipo = null, tAnim = null, tRedim = null, geracao = 0, glAtual = null;
  const CORES_MES = [210, 285, 320, 140, 95, 55, 190, 35, 25, 15, 205, 230]; // matiz de cada mês (jan..dez)

  function montar() {
    if (cv) return;
    cv = el('canvas', 'cenario-cv'); cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv);
  }
  function tamanho(fator) {
    const k = Math.min(devicePixelRatio || 1, 2560 / innerWidth) * fator;
    cv.width = Math.max(2, Math.round(innerWidth * k)); cv.height = Math.max(2, Math.round(innerHeight * k));
    return [cv.getContext('2d'), cv.width, cv.height];
  }

  // ------------------------------------------------------------ desenho na placa de vídeo (como o céu)
  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const RUIDO = `
precision highp float;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * ruido(p); p = m * p + 3.1; a *= .5; } return v; }`;
  /** Programa WebGL num canvas: devolve { gl, u(nome), desenhar() }. */
  function programa(canvas, frag, alfa) {
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true, alpha: alfa });
    if (!gl) return null;
    const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, RUIDO + frag));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    return { gl, u: (n) => gl.getUniformLocation(pr, n), desenhar: () => { gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
  }

  // ------------------------------------------------------------ Colina: o céu de dia do fundo Céu + uma colina com luz, grama e névoa
  const FRAG_COLINA = `
uniform vec2 R; uniform float S, camada, noite, alto;
uniform vec3 kZen, kHor, kSol, nC; // hora do dia: multiplicam as cores do dia (de dia, tudo 1)
vec4 acc = vec4(0.);
void sobre(vec3 c, float a){ acc.rgb = c * a + acc.rgb * (1. - a); acc.a = a + acc.a * (1. - a); }
// cristas, de trás para a frente: serra azul, colina longe, colina do meio e a da frente
float crista0(float x){ return .372 + .022 * sin(x * 7. + 1. + S) + .012 * sin(x * 19. + 4.) + .03 * exp(-pow((x - .2) / .1, 2.)); }
float crista1(float x){ return .345 + .03 * exp(-pow((x - .72) / .2, 2.)) + .008 * sin(x * 9. + 2. + S); }
float crista2(float x){ return .30 + .05 * exp(-pow((x - .9) / .26, 2.)) + .02 * exp(-pow((x - .12) / .18, 2.)) + .006 * sin(x * 7.3 + S); }
float crista3(float x){ return .215 + .085 * exp(-pow((x - .34) / .34, 2.)) + .01 * sin(x * 4.6 + .7 + S) - .035 * x; }
// nuvens de tempo bom: carneirinhos pequenos, mais achatados perto do horizonte
float nuvem(vec2 uv, float asp){
  float hy = uv.y - .33; if (hy <= 0.) return 0.;
  float z = 1. / (hy * 2.2 + .08);
  vec2 p = vec2((uv.x - .5) * asp * z * 1.1, z * 2.6) * 1.15 + S * 3.7;
  vec2 w = vec2(fbm(p * .6), fbm(p * .6 + 4.3));
  float n = fbm(p * 1.4 + w * 1.5);
  n += .35 * (fbm(p * 4.5 + w * 2.) - .5);
  return smoothstep(.56, .72, n) * smoothstep(.0, .06, hy);
}
vec3 grama(vec2 uv, float d, float asp, float perto, vec3 claro, vec3 escuro){
  // campo visto de longe: aveludado. Grão fino e igual, manchas largas e macias, topo mais amarelado onde bate o sol.
  vec2 q = vec2(uv.x * asp, d);
  vec3 c = mix(claro, escuro, smoothstep(.0, .22 + .25 * perto, d));
  c *= .94 + .1 * fbm(q * vec2(1.6, 3.2) + 2.7);                                     // manchas largas
  c = mix(c, c * vec3(1.06, 1.08, .8), smoothstep(.45, .8, fbm(q * vec2(2.4, 5.) + 9.)) * .35 * (1. - perto * .5)); // tons amarelados
  c *= 1. + .018 * sin(d * mix(160., 90., perto) + fbm(q * 3.) * 6.);                  // faixas suaves seguindo o morro
  float grao = h1(floor(gl_FragCoord.xy / mix(1., 1.6, perto)));
  c *= 1. + (grao - .5) * mix(.02, .05, perto);                                        // grão fino (sem riscos)
  return c;
}
void main(){
  vec2 uv = gl_FragCoord.xy / R; float asp = R.x / R.y, px = 1.2 / R.y;
  vec2 sol = vec2(.16, .93);
  float ds = length((uv - sol) * vec2(asp, 1.));
  // céu: azul fundo em cima, claro e leitoso no horizonte, brilho quente do sol
  vec3 zen = vec3(.13, .40, .86) * kZen, hor = vec3(.74, .88, .99) * kHor;
  vec3 col = mix(hor, zen, pow(clamp((uv.y - .3) / .7, 0., 1.), .7));
  col += vec3(1., .93, .75) * kSol * (.22 * exp(-ds * 2.6) + .35 * exp(-ds * 14.)) * (.25 + .75 * alto);
  if (noite > .01) { vec2 cel = floor(gl_FragCoord.xy / 4.), dentro = fract(gl_FragCoord.xy / 4.); vec2 pos = .3 + .4 * vec2(h1(cel + 1.7), h1(cel + 9.3)); float e = step(.993, h1(cel + S)) * smoothstep(.45, 0., length(dentro - pos)) * (.4 + .6 * h1(cel + 4.1)); col += vec3(.85, .9, 1.) * e * noite * smoothstep(.4, .7, uv.y); }
  // nuvens com luz vinda do sol (topo branco, base cinza-azulada, borda prateada)
  float veu = exp(-(uv.y - .33) * 14.) * .5;
  if (camada < .5) sobre(mix(col, hor * 1.02, veu), 1.);
  float n0 = camada > .5 && camada < 1.5 ? nuvem(uv, asp) : 0.;
  if (n0 > 0.) {
    vec2 passo = normalize(sol - uv) * .012; float sombra = 0.;
    for (int i = 1; i <= 4; i++) sombra += nuvem(uv + passo * float(i), asp);
    float luz = exp(-sombra * .7);
    vec3 cn = mix(vec3(.70, .78, .90), vec3(1.), luz) * nC;
    cn += vec3(1., .95, .8) * kSol * alto * luz * exp(-ds * 3.) * .35;
    cn = mix(cn, hor, smoothstep(.5, .34, uv.y) * .6);        // perto do horizonte, somem na névoa
    sobre(mix(cn, hor * 1.02, veu), n0 * .95);
  }
  vec3 neblina = hor * vec3(.97, 1., 1.);

  // camadas de relevo
  float c0 = crista0(uv.x), a0 = smoothstep(px, -px, uv.y - c0);
  vec3 col0 = mix(vec3(.45, .62, .78), neblina, .5 + .3 * smoothstep(.0, .05, c0 - uv.y));
  if (camada > 1.5 && camada < 2.5) sobre(col0, a0);   // a serra do fundo fica parada (é ela que dá a sensação de distância)

  float c1 = crista1(uv.x), a1 = smoothstep(px, -px, uv.y - c1), d1 = c1 - uv.y;
  vec3 col1 = grama(uv, d1, asp, 0., vec3(.62, .82, .42), vec3(.47, .70, .36));
  col1 = mix(col1, neblina, .45 - .15 * smoothstep(0., .04, d1));
  if (camada > 2.5 && camada < 3.5) sobre(col1, a1);

  float c2 = crista2(uv.x), a2 = smoothstep(px, -px, uv.y - c2), d2 = c2 - uv.y;
  float inc2 = (crista2(uv.x + .004) - crista2(uv.x - .004)) / .008;
  vec3 col2 = grama(uv, d2, asp, .3, vec3(.60, .84, .32), vec3(.33, .62, .20));
  col2 *= .9 + .2 * clamp(.5 - inc2 * 2.5, 0., 1.);          // encosta virada para o sol, mais clara
  col2 += vec3(1., .97, .75) * .12 * exp(-max(d2, 0.) * 120.);         // luz na crista
  col2 = mix(col2, neblina, .22 * exp(-max(d2, 0.) * 14.));
  if (camada > 3.5 && camada < 4.5) sobre(col2, a2);

  float c3 = crista3(uv.x), a3 = smoothstep(px, -px, uv.y - c3), d3 = c3 - uv.y;
  float inc3 = (crista3(uv.x + .004) - crista3(uv.x - .004)) / .008;
  vec3 col3 = grama(uv, d3, asp, 1., vec3(.64, .88, .28), vec3(.18, .48, .10));
  col3 *= .86 + .26 * clamp(.55 - inc3 * 2.5, 0., 1.);
  col3 *= 1. - .12 * smoothstep(.55, .8, fbm(vec2(uv.x * asp * 1.4, uv.y * 2.6) + 4. + S)); // sombra das nuvens
  col3 += vec3(1., .98, .78) * .18 * exp(-max(d3, 0.) * 160.);
  col3 = mix(col3, neblina, .12 * exp(-max(d3, 0.) * 20.));
  col3 *= 1. - .18 * smoothstep(.05, .25, d3) * smoothstep(.0, 1., uv.x * .5 + .5); // canto de baixo mais fundo
  if (camada > 4.5) sobre(col3, a3);

  // a grama recebe a luz da hora (fim de tarde quente, noite azulada e escura)
  if (camada > 1.5) acc.rgb *= nC * (1. - .35 * noite) * mix(.74, 1., alto);
  // vinheta bem leve e pontilhado (sem degraus no degradê)
  acc.rgb *= 1. - .1 * pow(length((uv - .5) * vec2(1., .8)), 2.);
  acc.rgb += (h1(gl_FragCoord.xy) - .5) / 140. * acc.a;
  gl_FragColor = acc;
}`;
  let camadas = [], mx = 0, my = 0, px = 0, py = 0, tMov = 0, tPasso = 0;
  // O mouse move as colinas a cada quadro (antes: 10 vezes por segundo, aos saltos), só enquanto elas ainda estão chegando
  // no lugar; com o mouse parado, nada roda. As camadas são só deslocadas pela placa de vídeo (o desenho não é refeito).
  addEventListener('mousemove', (e) => {
    mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
    if (tipo === 'colina' && !tMov && camadas.length) { tPasso = performance.now(); tMov = requestAnimationFrame(moverColina); }
  }, { passive: true });
  function moverColina(agora) {
    tMov = 0;
    if (tipo !== 'colina' || document.hidden || UI.semMovimento() || fundoParado(tipo)) return;
    const k = 1 - Math.exp(-Math.min(64, agora - tPasso) / 140); tPasso = agora; // segue o mouse com suavidade, igual em qualquer taxa de quadros
    px += (mx - px) * k; py += (my - py) * k;
    // parallax de verdade: cada fileira gira em volta do meio do campo. A de longe anda pouco e junto com o mouse,
    // a do meio quase nada para o outro lado, a da frente bem mais para o outro lado (a serra azul fica parada)
    const [, , longe, meio, perto] = camadas;
    const mov = (c, fx, fy, sc) => { if (c) c.style.transform = `translate3d(${(px * fx).toFixed(2)}px, ${(py * fy).toFixed(2)}px, 0) scale(${sc})`; };
    mov(longe, 4, 1.5, 1.02); mov(meio, -6, -2, 1.03); mov(perto, -18, -6, 1.05);
    if (Math.abs(mx - px) + Math.abs(my - py) > .002) tMov = requestAnimationFrame(moverColina);
  }
  function camadaColina(n, W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const p = programa(c, FRAG_COLINA, true);
    if (!p) return null;
    p.gl.uniform2f(p.u('R'), W, H); luzDaHora(p); p.gl.uniform1f(p.u('S'), (new Date().getDate() % 7) * .9); p.gl.uniform1f(p.u('camada'), n); p.desenhar();
    const fim = el('canvas', 'cenario-cv camada-' + n); fim.width = W; fim.height = H; fim.setAttribute('aria-hidden', 'true');
    fim.getContext('2d').drawImage(c, 0, 0);
    p.gl.getExtension('WEBGL_lose_context')?.loseContext();
    return fim;
  }
  // cores da hora, relativas ao dia (de dia dá 1 em tudo e a colina fica igual à de sempre)
  let chaveHora = '', tamDesenhado = '';
  // as cores da hora e a altura do sol em passos de 10% (no meio do dia as cores não mudam, mas o sol sobe e desce)
  const chaveColina = (pal) => pal.chave.split(';')[0] + '|' + Math.round((pal.P.alto || 0) * 10);
  function luzDaHora(p) {
    const um = { P: { zen: [1, 1, 1], hor: [1, 1, 1], sol: [1, 1, 1], nClara: [1, 1, 1], noite: 0, alto: 1 }, chave: 'dia' };
    const pal = typeof CeuFundo !== 'undefined' ? CeuFundo.paleta(true) : um, dia = typeof CeuFundo !== 'undefined' ? CeuFundo.dia() : um.P;
    const k = (a, b) => a.map((v, i) => v / Math.max(.01, b[i]));
    chaveHora = chaveColina(pal); // (o sol andando de lado não redesenha a colina)
    p.gl.uniform3fv(p.u('kZen'), k(pal.P.zen, dia.zen)); p.gl.uniform3fv(p.u('kHor'), k(pal.P.hor, dia.hor));
    p.gl.uniform3fv(p.u('kSol'), k(pal.P.sol, dia.sol)); p.gl.uniform3fv(p.u('nC'), pal.P.nClara);
    p.gl.uniform1f(p.u('noite'), pal.P.noite); p.gl.uniform1f(p.u('alto'), pal.P.alto);
  }
  /** chamado a cada minuto: a hora mudou de passo (amanhecer, fim de tarde...)? redesenha a colina */
  function hora() { if (!document.hidden && tipo === 'colina' && typeof CeuFundo !== 'undefined' && chaveColina(CeuFundo.paleta(true)) !== chaveHora) { tipo = null; ligar('colina'); } }
  // escondido (minimizado ou na bandeja), o tamanho da janela é falso: só confere a hora ao voltar
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !tipo) return;
    if (tamDesenhado !== innerWidth + 'x' + innerHeight) { const t0 = tipo; tipo = null; ligar(t0); } else hora();
  });
  function colina() {
    const [g, W, H] = tamanho(1);
    try {
      const ceu = camadaColina(0, W, H); if (ceu) g.drawImage(ceu, 0, 0);
      // nuvens numa faixa 1,5x mais larga, que vai e volta bem devagar; colinas com sobra para o parallax não mostrar a borda
      const nuv = camadaColina(1, Math.round(W * 1.5), H), serra = camadaColina(2, W, H), longe = camadaColina(3, W, H), meio = camadaColina(4, W, H), perto = camadaColina(5, W, H);
      camadas = [nuv, serra, longe, meio, perto];
      if (nuv) nuv.style.cssText = 'width:150%;';
      if (longe) longe.style.transform = 'scale(1.02)';
      if (meio) meio.style.transform = 'scale(1.03)';
      if (perto) perto.style.transform = 'scale(1.05)';
      for (const c of camadas) if (c && c !== serra) c.style.willChange = 'transform';
      cv.after(...camadas.filter(Boolean));
    } catch (e) { registrar('aviso', 'colina: ' + e.message); }
    // as nuvens andam sozinhas, bem devagar (~10 qps basta); parado, escondido ou no modo calmo: nada
    px = mx; py = my;
    const passo = () => {
      if (tipo !== 'colina') return;
      const parado = document.hidden || UI.semMovimento() || fundoParado(tipo);
      const nuv = camadas[0];
      if (!parado && nuv) nuv.style.transform = `translate3d(${(-50 / 3 + 50 / 3 * Math.sin(performance.now() / 48000)).toFixed(3)}%, 0, 0)`; // a faixa tem 1,5x a tela: anda no máximo 1/3 dela
      tAnim = setTimeout(passo, parado ? 1500 : document.hasFocus() ? 100 : 1000); // atrás de um jogo, bem mais devagar
    };
    passo();
    if (camadas.length) { tPasso = performance.now(); tMov ||= requestAnimationFrame(moverColina); }
  }

  // ------------------------------------------------------------ Onda: faixas de luz lisas, com brilho, na cor do mês
  const FRAG_ONDA = `
uniform vec2 R; uniform float t, matiz;
vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); return v * mix(vec3(1.), k, s); }
float onda(float x, float i){ return .56 + .075 * sin(x * 5.2 + t * .32 + i * .55) + .03 * sin(x * 10.7 - t * .21 + i * 1.7) + (i - 2.) * .011; }
void main(){
  vec2 uv = gl_FragCoord.xy / R; float h = matiz / 360.;
  vec3 col = mix(hsv(h, .78, .58), hsv(h, .82, .17), clamp(uv.x * .45 + (1. - uv.y) * .55, 0., 1.));
  col += hsv(h, .4, .55) * .22 * exp(-length((uv - vec2(.3, .8)) * vec2(1.4, 1.)) * 2.2); // luz suave no alto
  float px = 1. / R.y, brilho = 0., linha = 0.;
  for (int k = 0; k < 5; k++) {
    float i = float(k), y = onda(uv.x, i), d = abs(uv.y - y);
    brilho += exp(-d * 55.) * (k == 2 ? .16 : .05);
    linha += smoothstep(1.6 * px, 0., d - (k == 2 ? .7 * px : 0.)) * (k == 2 ? .55 : .22);
  }
  // o "lençol" de luz entre a primeira e a última onda
  float y0 = onda(uv.x, 0.), y1 = onda(uv.x, 4.);
  float dentro = smoothstep(min(y0, y1) - .002, min(y0, y1) + .03, uv.y) * smoothstep(max(y0, y1) + .002, max(y0, y1) - .03, uv.y);
  col += vec3(1.) * (brilho + linha + dentro * .05);
  // luzes desfocadas ao fundo (bokeh), subindo devagar; mais perto da onda, mais fortes
  vec2 a = vec2(uv.x * R.x / R.y, uv.y + t * .006) / .16;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cel = floor(a) + vec2(float(i), float(j));
    float r = h1(cel + 3.3);
    if (r < .8) continue;
    vec2 c = cel + .2 + .6 * vec2(h1(cel + 1.1), h1(cel + 7.7));
    c.x += .25 * sin(t * .15 + r * 6.3);
    float raio = .18 + .3 * h1(cel + 5.5), dd = length(a - c);
    float disco = smoothstep(raio, raio * .82, dd), aro = smoothstep(raio * .7, raio * .95, dd) * disco;
    float perto = exp(-abs(uv.y - .56) * 5.);
    col += hsv(h + .04 * (r - .5), .25, 1.) * (disco * .03 + aro * .035) * (.2 + .8 * perto);
  }
  col *= 1. - .32 * pow(length((uv - vec2(.45, .55)) * vec2(.9, 1.1)), 2.2);  // cantos mais escuros
  col += (h1(gl_FragCoord.xy + t) - .5) / 160.;
  gl_FragColor = vec4(col, 1.);
}`;
  function onda() {
    const k = Math.min(devicePixelRatio || 1, 1920 / innerWidth); // resolução cheia (até 1920 de largura)
    cv.width = Math.max(2, Math.round(innerWidth * k)); cv.height = Math.max(2, Math.round(innerHeight * k));
    let p = null;
    try { p = programa(cv, FRAG_ONDA, false); } catch (e) { registrar('aviso', 'onda: ' + e.message); }
    if (!p) return;
    glAtual = p.gl;
    p.gl.uniform1f(p.u('matiz'), CORES_MES[new Date().getMonth()]);
    let feito = false;
    const meu = ++geracao; // um laço por vez: ao religar (redimensionar), o laço velho para no próximo quadro
    const quadro = (agora) => {
      if (tipo !== 'onda' || meu !== geracao) return;
      const parado = document.hidden || UI.semMovimento() || fundoParado(tipo);
      if (!parado || !feito) { p.gl.uniform2f(p.u('R'), cv.width, cv.height); p.gl.uniform1f(p.u('t'), agora / 1000); p.desenhar(); feito = true; }
      tAnim = setTimeout(() => requestAnimationFrame(quadro), parado ? 1500 : document.hasFocus() ? 50 : 200); // ~20 qps; atrás de um jogo, 5 qps
    };
    requestAnimationFrame(quadro);
  }

  function ligar(novo) {
    novo = novo === 'colina' || novo === 'onda' ? novo : null;
    document.documentElement.classList.toggle('sem-bolhas', !!novo || eu.cenario === 'cor' || eu.bolhas === false);
    if (novo === tipo && cv) return;
    tipo = novo; clearTimeout(tAnim); geracao++;
    // canvas novo a cada troca (um é 2D, o outro WebGL); o contexto WebGL é solto na hora (o Chromium tem limite)
    try { glAtual?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
    glAtual = null;
    cv?.remove(); cv = null;
    for (const c of camadas) c?.remove();
    camadas = []; cancelAnimationFrame(tMov); tMov = 0;
    if (!tipo) return;
    montar(); tamDesenhado = innerWidth + 'x' + innerHeight;
    (tipo === 'colina' ? colina : onda)();
  }
  addEventListener('resize', () => { if (!tipo || document.hidden) return; clearTimeout(tRedim); tRedim = setTimeout(() => { const t0 = tipo; tipo = null; ligar(t0); }, 300); });
  return { ligar, hora };
})();

// ------------------------------------------------------------ rastro do mouse: bolhinhas e brilhos (atrás dos painéis)
// Nascem onde o mouse passa (uma a cada ~22 px andados), sobem um pouco e somem em ~1 s.
// O canvas só anima enquanto tem partícula viva: com o mouse parado, nada roda.
// Rastros: "luz" (padrão: um fio de luz que some rápido, com faíscas), "bolhas" (bolhinhas e brilhos), "folhas" (folhinhas
// verdes caindo) e "brilhos" (só estrelinhas). Tudo só anima enquanto há algo na tela.
const RASTROS = [['luz', 'Luz'], ['bolhas', 'Bolhas'], ['brilhos', 'Brilhos'], ['folhas', 'Folhas'], ['nenhum', 'Nenhum']];
// alvo: canvas da prévia (Aparência); sem alvo, o rastro da tela inteira, que segue o mouse
function fazerRastro(alvo) {
  let tipo = 'luz', fio = [];
  // cor do rastro (luz e brilhos): o brilho em volta é a cor, o miolo é ela bem clara
  let brilhoC = [120, 200, 255], miolo = [235, 250, 255];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`; // fio: pontos recentes do mouse (para a luz)
  let cv = null, g = null, parts = [], anim = 0, ux = null, uy = null, dpr = 1, sujo = null;
  const MAX = 46;
  function tamanho() { sujo = null; dpr = Math.min(2, devicePixelRatio || 1); cv.width = (alvo ? alvo.clientWidth : innerWidth) * dpr; cv.height = (alvo ? alvo.clientHeight : innerHeight) * dpr; }
  function nascer(x, y) {
    if (parts.length >= MAX) parts.shift();
    const bolha = tipo === 'bolhas' ? Math.random() < .55 : false, folha = tipo === 'folhas';
    parts.push({ x: x + (Math.random() - .5) * 8, y: y + (Math.random() - .5) * 8, vx: (Math.random() - .5) * .25, vy: -.25 - Math.random() * .45,
      r: bolha ? 2.5 + Math.random() * 4 : folha ? 3.5 + Math.random() * 2.5 : 1 + Math.random() * 1.6, bolha, folha, ini: performance.now(), vida: folha ? 1300 + Math.random() * 700 : 700 + Math.random() * 600, giro: Math.random() * 6,
      tom: Math.random() });
    if (folha) { const p = parts[parts.length - 1]; p.vy = .25 + Math.random() * .35; p.vx = (Math.random() - .5) * .5; }
    if (!anim) anim = requestAnimationFrame(quadro);
  }
  function quadro(agora) {
    anim = 0;
    if (!cv) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // apaga só onde o quadro anterior desenhou (a tela inteira a cada quadro custava à toa)
    if (sujo) g.clearRect(sujo[0], sujo[1], sujo[2] - sujo[0], sujo[3] - sujo[1]);
    parts = parts.filter((p) => agora - p.ini < p.vida);
    // luz: o fio dos últimos 0,32 s, mais fino e apagado na ponta, somado à cor de trás (brilha)
    fio = fio.filter((q) => agora - q.t < 110);
    if (fio.length > 1) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 1; i < fio.length; i++) {
        const a = 1 - (agora - fio[i].t) / 110, q0 = fio[i - 1], q1 = fio[i];
        g.strokeStyle = rgba(brilhoC, .055 * a); g.lineWidth = 4 * a + 1;
        g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.stroke();
        g.strokeStyle = rgba(miolo, .26 * a); g.lineWidth = 1 * a + .3;
        g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.stroke();
      }
      const h = fio[fio.length - 1], gr = g.createRadialGradient(h.x, h.y, 0, h.x, h.y, 14);
      gr.addColorStop(0, rgba(miolo, .14)); gr.addColorStop(.4, rgba(brilhoC, .05)); gr.addColorStop(1, rgba(brilhoC, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(h.x, h.y, 14, 0, 7); g.fill();
      g.restore();
    }
    for (const p of parts) {
      const t = (agora - p.ini) / p.vida, a = Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - t);
      p.x += p.vx; p.y += p.vy; p.vy *= .995;
      if (p.folha) {
        // folhinha: gira e balança caindo
        const r = p.r;
        g.save(); g.translate(p.x + Math.sin(t * 6 + p.giro) * 3, p.y); g.rotate(p.giro + t * 2.4);
        g.fillStyle = `hsla(${95 + p.tom * 30}, 70%, ${45 + p.tom * 12}%, ${.85 * a})`;
        g.beginPath(); g.moveTo(0, -r * 1.3); g.quadraticCurveTo(r, 0, 0, r * 1.3); g.quadraticCurveTo(-r, 0, 0, -r * 1.3); g.fill();
        g.strokeStyle = `rgba(235,255,210,${.6 * a})`; g.lineWidth = .6; g.beginPath(); g.moveTo(0, -r * 1.1); g.lineTo(0, r * 1.1); g.stroke();
        g.restore();
      } else if (p.bolha) {
        // bolhinha de vidro: aro claro e um brilho no canto
        const r = p.r * (1 + t * .4);
        g.strokeStyle = `rgba(255,255,255,${.55 * a})`; g.lineWidth = 1;
        g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke();
        g.fillStyle = `rgba(255,255,255,${.12 * a})`; g.fill();
        g.fillStyle = `rgba(255,255,255,${.85 * a})`; g.beginPath(); g.arc(p.x - r * .35, p.y - r * .4, r * .22, 0, 7); g.fill();
      } else {
        // brilho: pontinho com uma cruz fina que gira devagar
        const r = p.r * 3.5 * a;
        g.save(); g.translate(p.x, p.y); g.rotate(p.giro + t * 1.5);
        g.fillStyle = rgba(miolo, (tipo === 'luz' ? .5 : .9) * a); g.beginPath(); g.arc(0, 0, p.r * .8, 0, 7); g.fill();
        g.fillStyle = rgba(brilhoC, .55 * a); g.fillRect(-r, -.4, r * 2, .8); g.fillRect(-.4, -r, .8, r * 2);
        g.restore();
      }
    }
    sujo = null;
    const marca = (x, y, m) => { if (!sujo) sujo = [x - m, y - m, x + m, y + m]; else { sujo[0] = Math.min(sujo[0], x - m); sujo[1] = Math.min(sujo[1], y - m); sujo[2] = Math.max(sujo[2], x + m); sujo[3] = Math.max(sujo[3], y + m); } };
    if (fio.length > 1) for (const q of fio) marca(q.x, q.y, 18);
    for (const p of parts) marca(p.x, p.y, p.r * 6 + 10);
    if (parts.length || fio.length > 1) anim = requestAnimationFrame(quadro);
  }
  function mover(x, y) {
    if (!cv) return;
    if (tipo === 'luz') {
      fio.push({ x, y, t: performance.now() });
      if (fio.length > 40) fio.shift();
      if (!anim) anim = requestAnimationFrame(quadro);
    }
    if (ux == null) { ux = x; uy = y; return; }
    const d = Math.hypot(x - ux, y - uy);
    if (d < (tipo === 'luz' ? 260 : 50)) return; // de vez em quando, não a cada passo
    ux = x; uy = y;
    nascer(x, y);
  }
  if (!alvo) {
    addEventListener('mousemove', (e) => mover(e.clientX, e.clientY), { passive: true });
    addEventListener('resize', () => { if (cv) tamanho(); });
  }
  return {
    mover,
    cor(hex) {
      if (!/^#[0-9a-f]{6}$/i.test(hex || '')) hex = '#78c8ff';
      brilhoC = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      miolo = brilhoC.map((v) => Math.round(v + (255 - v) * .78));
    },
    ligar(qual) {
      tipo = RASTROS.some(([k]) => k === qual) ? qual : 'luz';
      if (alvo) { cv = alvo; g ||= cv.getContext('2d'); tamanho(); parts = []; fio = []; ux = null; if (tipo === 'nenhum') g.clearRect(0, 0, cv.width, cv.height); return; }
      const sim = tipo !== 'nenhum' && !UI.semMovimento();
      if (sim && !cv) { cv = el('canvas', 'luz-mouse'); cv.setAttribute('aria-hidden', 'true'); g = cv.getContext('2d'); tamanho(); document.body.prepend(cv); }
      if (!sim && cv) { cancelAnimationFrame(anim); anim = 0; parts = []; fio = []; cv.remove(); cv = null; }
    },
  };
}
const LuzMouse = fazerRastro(null);
