'use strict';
// Fundo "Céu": nuvens desenhadas pela placa de vídeo UMA vez (shader) e guardadas como imagem.
// Muda sozinho com a hora (madrugada, amanhecer, dia, fim de tarde, noite) e com o clima (se ligado em Aparência):
// limpo, poucas nuvens, nublado, neblina, chuva e tempestade com raios.
// Parado não gasta nada; a chuva cai numa camada leve (meia resolução, ~15 qps) só com a janela à vista e sem
// o modo calmo; os raios piscam de vez em quando na tempestade.

const CeuFundo = (() => {
  let ligado = false, chaveAtual = '', semente = Math.floor(Math.random() * 1000) + 1;
  let caixa = null, imagem = null, chuvaCv = null, clarao = null, raioCv = null;
  let tChuva = null, tRaio = null, gotas = [], tRedim = null;
  // nuvens que deslizam: faixa de FAIXA telas; anda "px" pixels; quando passa de meia tela, desenha a continuação
  const FAIXA = 1; // a faixa tem a largura da tela (as nuvens não deslizam mais)
  let nuvens = null, desl = 0, px = 0, tMexe = null, base = null;
  let brilhoCv = null, estrelasCv = null, tBrilho = null, tEstrelas = null, cintilantes = [];
  let geracaoEstrelas = 0;
  let forma = 0, vooCv = null, arcoCv = null, nevoaCv = null, tVoo = null, tNevoa = null, climaAntes = null, vidro = [];
  let astrosDiv = null, solCv = null, luaCv = null, luaFeita = '', solFeito = '';

  // ------------------------------------------------------------ o desenho (GLSL)
  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
precision highp float;
uniform vec2 R, T; uniform float S, modo, L, desl, ev, px, escT;
uniform vec3 zen, hor, solCor, nClara, nEscura;
uniform vec2 sol, luaXY; uniform float cob, esc, noite, lua, nevoa, chuva, altoSol, qual;
float aberto(){ return clamp(1. - cob, 0., 1.); }
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * ruido(p); p = m * p + 3.1; a *= .5; } return v; }
// posição no "teto": perto do horizonte as nuvens ficam menores e achatadas (perspectiva leve)
vec2 teto(vec2 uv){ float asp = T.x / T.y; float z = 1. / (uv.y * .8 + .3);
  return vec2((uv.x - .5) * asp * z * .95, z * 1.7) * 1.25 + S * .173; }
// nuvens finas e altas (cirros), esticadas pelo vento; só com o céu aberto
float cirros(vec2 uv){ vec2 p = teto(uv) * vec2(.35, 1.8) + 11.; float n = fbm(p + fbm(p * 2.) * .8); return smoothstep(.6, .9, n) * aberto() * .28 * smoothstep(.3, .7, uv.y); }
// ---------- nuvens de volume: ruído 3D numa camada do céu, com a luz do sol atravessando
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// cada camada girada (sem isso o ruído segue a grade e as nuvens saem quadradas)
const mat3 GIRO = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);
float fbm3(vec3 p, int o){ float v = 0., a = .5; p = GIRO * p; for (int i = 0; i < 5; i++) { if (i >= o) break; v += a * n3(p); p = GIRO * p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return v; }
const float BASE = 1., TOPO = 2.3;
float kd = 1.; // tamanho das bolhas: fixo em cada raio (mudando ao longo dele, saíam listras)
// células (Worley): 1 no centro de cada bolha. É o que dá o "couve-flor" dos cúmulos (só ruído comum sai em blocos)
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float celula(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 1.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(x, y, z), r = o + h33(i + o) - f; d = min(d, dot(r, r)); }
  return 1. - sqrt(d); }
float remap(float v, float a, float b, float c, float d){ return c + (v - a) / (b - a) * (d - c); }
// densidade: cúmulos em cúpula (o miolo sobe mais que a borda, a base é reta), inflados por células (couve-flor).
// Bem em cima há menos nuvens, mas inteiras: antes elas eram apagadas aos poucos ali e viravam um borrão.
float dens(vec3 p, bool detalhe){
  float hn = (p.y - BASE) / (TOPO - BASE);
  if (hn < 0. || hn > 1.) return 0.;
  float dist = length(p.xz);
  vec3 q = p * .62 + vec3(S * .37 + desl * 2.2, 0., S * .21 + ev * .3);
  float c = clamp(cob, 0., 1.2);
  float lim = mix(.57, .35, c) + .2 * (1. - smoothstep(2.5, 6., dist)) * (1. - smoothstep(.85, 1.05, c));
  float cov = fbm3(q, 4) + n3(q * 4.1 + 7.) * .1 - lim; // 3 oitavas: sem a chuva de nuvenzinhas soltas
  if (cov < -.08) return 0.; // longe de qualquer nuvem: nem calcula as células
  float topo = clamp(.22 + cov * 3.2, .15, 1.);
  float D0 = clamp(cov * 3. + .3, 0., 1.) * smoothstep(0., .06, hn) * (1. - smoothstep(topo * .45, topo, hn));
  if (D0 <= 0.) return 0.;
  vec3 qc = q + p * .62 * (kd - 1.); // perto (alto na tela), bolhas menores: nuvem grande e lisa parecia um borrão
  float cel = detalhe ? celula(qc * 3.4) * .5 + celula(qc * 7.1) * .3 + celula(qc * 14.3) * .2 : celula(qc * 3.4); // a luz não precisa do detalhe
  float d = remap(D0, (1. - cel) * .85, 1., 0., 1.);
  if (d <= 0.) return 0.;
  // borda: comida por ruído fino (fiapos macios), mais na base e nas laterais do que no topo iluminado
  if (detalhe) d -= fbm3(qc * 22. + 3.1, 3) * .3 * (1. - d) * mix(1.4, .3, hn) * clamp(1.4 - dist * .045, .35, 1.);
  d = max(d, 0.);
  return d * smoothstep(0., .1, d) * 10.;
}
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / pow(1. + g2 - 2. * g * c, 1.5) / 12.566; }
vec3 raio(vec2 s, float asp){ return normalize(vec3((s.x - .5) * asp, s.y * .8 + .03, 1.2)); }
vec4 volume(vec2 u, float asp){
  vec3 dir = raio(u, asp);
  if (dir.y < .004) return vec4(0.);
  vec3 sd = raio(sol, asp);
  kd = mix(1., 1.2, smoothstep(.22, .5, dir.y));
  float t0 = BASE / dir.y, t1 = min(TOPO / dir.y, t0 + 7.);
  if (t0 > 45.) return vec4(0.);
  // passo de tamanho fixo: raio comprido (nuvem perto, de lado) ganha mais passos; com número fixo, saía em fatias
  int N = int(clamp((t1 - t0) / (qual > .5 ? .03 : .045), 24., 200.));
  float dt = (t1 - t0) / float(N), t = t0 + dt * (.5 + (h1(gl_FragCoord.xy * .37) - .5) * .3); // um sorteio pequeno por pixel: sem ele, nuvem perto do sol saía em anéis
  float cs = dot(dir, sd);
  float f1 = min(mix(hg(cs, .6), hg(cs, -.2), .3) * 12.566, 2.), f2 = min(mix(hg(cs, .3), hg(cs, -.1), .4) * 12.566, 2.), fp = min(hg(cs, .85) * 12.566, 8.);
  vec3 ambTop = mix(zen, nClara, .6), ambBot = mix(mix(nEscura, zen, .3 * altoSol), hor, .15) * mix(.92, .7, altoSol), luzSol = mix(nClara, solCor, .25 * clamp(altoSol * 4., 0., 1.)); // de noite, sem sol (a nuvem não brilha azul)
  float baixo = (1. - clamp(altoSol * 5., 0., 1.)) * (1. - noite) * (1. - esc * .7);
  vec3 C = vec3(0.); float T = 1.;
  for (int i = 0; i < 200; i++) {
    if (i >= N || T < .015) break;
    vec3 p = dir * t;
    float d = dens(p, true);
    if (d > .002) {
      // quanta nuvem há entre o ponto e o sol
      float od = 0.;
      for (int j = 1; j <= 4; j++) { if (qual < .5 && j > 3) break; od += dens(p + sd * (.07 * float(j * j)), false) * .07 * float(2 * j - 1); }
      // luz que atravessa e volta várias vezes: o miolo não fica preto e a borda contra o sol acende
      float luz = (exp(-od * 1.2) * f1 * .75 + exp(-od * .4) * f2 * .3 + exp(-od * .12) * .24) * (1. - esc * .6);
      float po = 1. - exp(-d * 1.6);                                        // efeito pó: gomo voltado para o sol claro, dobra escura
      float hn = (p.y - BASE) / (TOPO - BASE);
      vec3 amb = mix(ambBot, ambTop, smoothstep(0., .9, hn));             // de baixo, a cor do horizonte; de cima, a do céu
      vec3 c = amb * mix(.38, .55, hn) + luzSol * (1. - exp(-luz * mix(.45, 1., po) * 2.2)) * .72; // sem estourar: o lado claro ainda tem degradê, a base fica mais escura
      c += solCor * (1. - po) * exp(-od * .7) * fp * .15 * (1. - esc) * (1. - noite * .9);    // borda prateada (ou dourada) com o sol logo atrás
      // sol baixo: a luz chega por baixo e pinta a base e os lados de laranja e rosa (fim de tarde vivo, não marrom)
      c += solCor * solCor * baixo * exp(-od * .35) * (1. - hn * .65) * (.35 + .65 * po) * .5;
      if (lua > .01) c += vec3(.5, .6, .85) * luz * lua * .2;
      c = mix(c, hor * 1.02, 1. - exp(-t * .055));                        // ao longe, some na névoa do horizonte
      float a = 1. - exp(-d * dt * 14.);
      C += T * a * c; T *= 1. - a;
    }
    t += dt;
  }
  float A = (1. - T) * smoothstep(.0, .04, u.y);
  return vec4(C * smoothstep(.0, .04, u.y), A);
}
void main(){
  // posição na tela (na camada de nuvens, a faixa começa "desl" telas à direita e tem L telas de largura)
  vec2 u = gl_FragCoord.xy / R;
  vec2 uv = vec2(u.x * L + desl, u.y);
  float asp = T.x / T.y, h = uv.y;
  vec2 d = (uv - sol) * vec2(asp, 1.);
  float ds = length(d);
  float hz = exp(-h * (7. - nevoa * 5.)) * (.22 + nevoa * .55);   // véu claro perto do horizonte
  vec3 corVeu = hor * 1.03, corNevoa = mix(hor, vec3(.86, .88, .9), .5);
  float pont = (h1(gl_FragCoord.xy + 7.) - .5) / 160.;           // pontilhado: sem degraus no degradê
  if (modo < .5) {
    vec3 ceu = mix(hor, zen, pow(clamp(h, 0., 1.), .55));
    float disco = 0.; // sol e lua: não escurecem no tema escuro (escurecidos, viravam um disco cinza)
    ceu += solCor * (.26 * exp(-ds * 2.4) + .5 * exp(-ds * 13.)) * aberto();
    if (noite > .01) {
      vec2 cel = floor(gl_FragCoord.xy / (3. * px)), dentro = fract(gl_FragCoord.xy / (3. * px));
      float r = h1(cel + S);
      vec2 pos = .3 + .4 * vec2(h1(cel + 1.7), h1(cel + 9.3)); // longe da borda da célula: estrela inteira
      float e = step(.982, r) * smoothstep(.55, 0., length(dentro - pos)) * (.35 + .65 * h1(cel + 4.1));
      ceu += vec3(.85, .9, 1.) * e * smoothstep(.04, .45, h) * aberto() * noite;
      vec2 rv = mat2(.8, -.6, .6, .8) * (uv - .5) * vec2(asp, 1.);
      float faixa = exp(-pow(rv.y * 3.2 + .15 * fbm(rv * 3. + 2.), 2.) * 3.) * (.55 + .45 * fbm(rv * vec2(6., 18.) + 7.));
      ceu += vec3(.42, .46, .62) * faixa * .07 * noite * aberto() * smoothstep(.05, .5, h);
    }
    // o disco do sol e a lua ficam numa camada própria (ceu.js, astros): andam sem redesenhar o céu e sem "sol fantasma" no fade
    if (lua > .01) { float dl = length((uv - luaXY) * vec2(asp, 1.)); ceu += vec3(.45, .52, .7) * exp(-dl * 6.) * .3 * aberto() * lua; }
    if (altoSol > .01) ceu += solCor * .35 * exp(-ds * 40.) * aberto() * altoSol; // halo em volta do disco
    // com o céu fechado, o fundo atrás das nuvens já é cinza (as nuvens que deslizam tampam o resto)
    ceu = mix(ceu, mix(nEscura, nClara, .45), smoothstep(.85, 1.1, cob) * .7);
    ceu = mix(ceu, corVeu, hz);
    ceu = mix(ceu, corNevoa, nevoa * .38);
    ceu *= 1. - escT * (1. - disco);
    gl_FragColor = vec4(ceu + pont, 1.);
    return;
  }
  // ---- nuvens (cor pré-multiplicada pela transparência)
  vec4 vol = volume(u, asp);
  vec3 C = vol.rgb; float A = vol.a;
  C *= 1. - esc * .25;                                                   // tempo fechado: mais pesadas
  float ca = cirros(uv) * (1. - A);
  C += mix(nClara, solCor, .35) * ca; A += ca;
  // cortinas de chuva caindo das nuvens (andam junto com elas)
  float cortina = fbm(vec2(uv.x * 14. + S, uv.y * .9)) * smoothstep(.8, .1, h);
  float k = chuva * smoothstep(.45, .7, cortina) * .5;
  C = C * (1. - k) + nEscura * .8 * k; A = A + k * (1. - A);
  // o mesmo véu do céu, por cima das nuvens
  C = mix(C, corVeu * A, hz);
  C = mix(C, corNevoa * A, nevoa * .38);
  gl_FragColor = vec4(C + pont * A, A);
}`;

  // ------------------------------------------------------------ cores por hora e clima
  const c = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  // sol: de onde vem a luz (à noite, quase no horizonte e fraca); lua: onde ela aparece
  const PERIODOS = {
    madrugada: { zen: '#04070f', hor: '#141c33', sol: '#8aa0d0', nClara: '#3a4560', nEscura: '#0b0f1c', solXY: [.2, .04], luaXY: [.66, .74], noite: 1, lua: 1, alto: 0 },
    amanhecer: { zen: '#3b5a9a', hor: '#f6b08a', sol: '#ffcf9a', nClara: '#ffe2cc', nEscura: '#8a6a8c', solXY: [.2, .1], luaXY: [.66, .74], noite: 0, lua: 0, alto: .25 },
    dia: { zen: '#2f7fd6', hor: '#bcdcf5', sol: '#fff4d6', nClara: '#ffffff', nEscura: '#cfdcec', solXY: [.74, .82], luaXY: [.82, .82], noite: 0, lua: 0, alto: 1 },
    tarde: { zen: '#3b4d8f', hor: '#ff9e5e', sol: '#ffc070', nClara: '#ffd8b8', nEscura: '#7e5677', solXY: [.8, .12], luaXY: [.42, .8], noite: 0, lua: 0, alto: .25 },
    noite: { zen: '#060a18', hor: '#1d2a4c', sol: '#9fb2e0', nClara: '#4a5675', nEscura: '#10152a', solXY: [.82, .04], luaXY: [.42, .8], noite: 1, lua: 1, alto: 0 },
    // hora dourada (logo depois de nascer e antes de se pôr), pôr do sol rosado e hora azul (logo antes de nascer e depois de se pôr)
    dourada: { zen: '#4a86cf', hor: '#ffd59a', sol: '#ffd27a', nClara: '#fff0d8', nEscura: '#b39a8c', solXY: [.5, .3], luaXY: [.5, .5], noite: 0, lua: 0, alto: .6 },
    rosa: { zen: '#3e4c92', hor: '#ff8f9a', sol: '#ffae72', nClara: '#ffcdc4', nEscura: '#7a4f78', solXY: [.9, .03], luaXY: [.5, .5], noite: .15, lua: 0, alto: .1 },
    azul: { zen: '#162a66', hor: '#6a82c2', sol: '#b6c3ff', nClara: '#8696c8', nEscura: '#27325e', solXY: [.94, -.05], luaXY: [.5, .5], noite: .45, lua: .5, alto: 0 },
  };
  const numerica = (P) => ({ zen: c(P.zen), hor: c(P.hor), sol: c(P.sol), nClara: c(P.nClara), nEscura: c(P.nEscura), solXY: P.solXY, luaXY: P.luaXY, noite: P.noite, lua: P.lua, alto: P.alto });
  const misturar = (A, B, k) => {
    const m = (x, y) => (Array.isArray(x) ? x.map((v, i) => v + (y[i] - v) * k) : x + (y - x) * k);
    return Object.fromEntries(Object.keys(A).map((n) => [n, m(A[n], B[n])]));
  };
  // ------------------------------------------------------------ sol e lua de verdade
  // O nascer e o pôr do sol vêm da cidade do clima (Open-Meteo); sem ela, são calculados pela data e pela posição
  // (sem cidade: pelo fuso do PC). O dia passa por hora azul, nascer, hora dourada, dia, hora dourada,
  // pôr do sol rosado, hora azul e noite, nos horários de hoje.
  const FUSOS = {
    'America/Sao_Paulo': [-23.5, -46.6], 'America/Bahia': [-13, -38.5], 'America/Fortaleza': [-3.7, -38.5], 'America/Recife': [-8, -34.9],
    'America/Belem': [-1.5, -48.5], 'America/Manaus': [-3.1, -60], 'America/Cuiaba': [-15.6, -56.1], 'America/Campo_Grande': [-20.5, -54.6],
    'America/Porto_Velho': [-8.8, -63.9], 'America/Rio_Branco': [-10, -67.8], 'America/Boa_Vista': [2.8, -60.7], 'America/Araguaina': [-7.2, -48.2],
    'America/Maceio': [-9.7, -35.7], 'America/Noronha': [-3.9, -32.4], 'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'America/Montevideo': [-34.9, -56.2],
    'America/Santiago': [-33.4, -70.7], 'America/Asuncion': [-25.3, -57.6], 'America/La_Paz': [-16.5, -68.1], 'America/Lima': [-12, -77],
    'America/Bogota': [4.7, -74.1], 'America/Caracas': [10.5, -66.9], 'America/Mexico_City': [19.4, -99.1], 'America/New_York': [40.7, -74],
    'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105], 'America/Los_Angeles': [34, -118.2], 'America/Toronto': [43.7, -79.4],
    'Europe/Lisbon': [38.7, -9.1], 'Europe/London': [51.5, -0.1], 'Europe/Madrid': [40.4, -3.7], 'Europe/Paris': [48.9, 2.4], 'Europe/Berlin': [52.5, 13.4],
    'Europe/Rome': [41.9, 12.5], 'Europe/Athens': [38, 23.7], 'Europe/Moscow': [55.8, 37.6], 'Africa/Luanda': [-8.8, 13.2], 'Africa/Maputo': [-26, 32.6],
    'Asia/Tokyo': [35.7, 139.7], 'Asia/Shanghai': [31.2, 121.5], 'Asia/Kolkata': [28.6, 77.2], 'Australia/Sydney': [-33.9, 151.2],
  };
  // fuso que não está na lista: longitude pelo horário de inverno do fuso (sem latitude conhecida, dia e noite de 12 h)
  const posicaoDoFuso = () => {
    let zona = ''; try { zona = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* sem Intl */ }
    if (FUSOS[zona]) return FUSOS[zona];
    const ano = new Date().getFullYear();
    const min = Math.max(new Date(ano, 0, 1).getTimezoneOffset(), new Date(ano, 6, 1).getTimezoneOffset());
    return [0, -min / 4];
  };
  let fusoPos = null;
  const RAD = Math.PI / 180;
  const posicao = () => (eu.clima?.lat != null ? [Number(eu.clima.lat), Number(eu.clima.lon)] : (fusoPos ||= posicaoDoFuso()));
  const dataLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const minutoDe = (iso, d) => { const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/.exec(typeof iso === 'string' ? iso : ''); return m && m[1] === dataLocal(d) ? +m[2] * 60 + +m[3] : null; };
  function solCalculado(d, lat, lon) {
    const dia = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    const g = (2 * Math.PI / 365) * (dia - 1);
    const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
    const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
    const cosH = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(dec)) - Math.tan(lat * RAD) * Math.tan(dec);
    const H = Math.acos(Math.max(-1, Math.min(1, cosH))) / RAD;
    const fuso = -d.getTimezoneOffset();
    return { nasc: 720 - 4 * (lon + H) - eq + fuso, por: 720 - 4 * (lon - H) - eq + fuso, dec };
  }
  function horasDoSol(d) {
    const [lat, lon] = posicao();
    const calc = solCalculado(d, lat, lon);
    const ca = typeof climaAgora !== 'undefined' && eu.clima?.ligado ? climaAgora : null;
    const n = minutoDe(ca?.nascer, d), p = minutoDe(ca?.por, d);
    return { nasc: n ?? calc.nasc, por: p ?? calc.por, lat, dec: calc.dec };
  }
  /** Pontos do dia de hoje (minutos): entre eles, as cores se misturam aos poucos. */
  function roteiroDoDia(n, p) {
    const r = [[0, 'madrugada'], [n - 95, 'madrugada'], [n - 35, 'azul'], [n + 5, 'amanhecer'], [n + 45, 'dourada'], [n + 110, 'dia'],
      [p - 110, 'dia'], [p - 45, 'dourada'], [p + 3, 'rosa'], [p + 32, 'azul'], [p + 85, 'noite'], [1400, 'noite'], [1440, 'madrugada']];
    for (let i = 1; i < r.length; i++) r[i][0] = Math.min(1440 - (r.length - 1 - i), Math.max(r[i][0], r[i - 1][0] + 1)); // sempre em ordem
    return r;
  }
  /** Fase da lua hoje: 0 = nova, .5 = cheia (lua nova de referência: 6/1/2000 18:14 UTC). */
  const faseDaLua = (d) => { const f = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1; return f < 0 ? f + 1 : f; };
  /** Onde estão o sol e a lua agora (fração da tela, y = 0 no horizonte) e quanto aparecem. */
  function astros(d) {
    const { nasc, por, lat, dec } = horasDoSol(d);
    const min = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    const meioDia = 90 - Math.abs(lat * RAD - dec) / RAD;                 // altura do sol ao meio-dia (graus)
    const topo = .3 + .52 * Math.min(1, Math.max(0, meioDia / 90));         // no verão o arco sobe mais
    const t = (min - nasc) / (por - nasc);
    let solXY, alto;
    if (t >= 0 && t <= 1) {
      const s = Math.sin(Math.PI * t);
      solXY = [.06 + .88 * t, .015 + topo * Math.pow(s, .85)]; alto = Math.min(1, s * 1.5);
    } else { // abaixo do horizonte: perto da hora, só o brilho aparece por baixo
      const longe = t < 0 ? (nasc - min + 1440) % 1440 : (min - por + 1440) % 1440;
      solXY = [t < 0 ? .06 : .94, -.02 - Math.min(.6, longe / 160)]; alto = 0;
    }
    // lua: passa no alto ~12 h depois do sol na cheia e junto com ele na nova; fica 12 h no céu
    const fase = faseDaLua(d), passa = (720 + fase * 1440) % 1440;
    let dl = min - passa; if (dl > 720) dl -= 1440; if (dl < -720) dl += 1440;
    const sl = (dl + 360) / 720, iluminada = (1 - Math.cos(2 * Math.PI * fase)) / 2;
    const acima = sl > 0 && sl < 1;
    const luaXY = acima ? [.06 + .88 * sl, .04 + .66 * Math.pow(Math.sin(Math.PI * sl), .85)] : [.5, -.5];
    return { solXY, alto, luaXY, luaAcima: acima && iluminada > .03, fase, iluminada, sul: lat < 0, nasc, por };
  }
  /** Sol e lua parados onde a paleta manda (Hora do dia desligada e testes). */
  const astrosFixos = (P) => ({ solXY: P.solXY, alto: P.alto, luaXY: P.luaXY, luaAcima: P.lua > 0, fase: .5, iluminada: 1, sul: posicao()[0] < 0 });
  /** Paleta da hora: dentro de uma passagem (amanhecer, entardecer...), muda em 12 passos.
   *  O brilho do sol anda em passos de 4% da tela (o disco e a lua ficam numa camada própria, que anda sem redesenhar o céu). */
  function paletaAgora(d, doFundo) {
    if (doFundo && eu.horaDia === false) return { P: numerica(PERIODOS.dia), nome: 'dia', chave: 'dia', A: astrosFixos(PERIODOS.dia) }; // "Hora do dia" desligada: sempre de dia
    d = d || new Date();
    const min = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    const A = astros(d), ROT = roteiroDoDia(A.nasc, A.por);
    let i = 0;
    while (i < ROT.length - 2 && min >= ROT[i + 1][0]) i++;
    const [m0, p0] = ROT[i], [m1, p1] = ROT[i + 1];
    let k = p0 === p1 ? 0 : Math.max(0, Math.min(1, (min - m0) / (m1 - m0)));
    k = Math.round(k * 12) / 12;
    const suave = k * k * (3 - 2 * k);
    const P = misturar(numerica(PERIODOS[p0]), numerica(PERIODOS[p1]), suave);
    // posição do brilho do sol em passos (cada passo redesenha o céu com fade; o disco anda à parte)
    const q = (v) => Math.round(v * 25) / 25;
    P.solXY = [q(A.solXY[0]), q(Math.max(-.62, A.solXY[1]))]; P.alto = Math.round(A.alto * 10) / 10;
    P.luaXY = A.luaAcima ? [q(A.luaXY[0]), q(A.luaXY[1])] : [.5, -.5];
    P.lua = A.luaAcima ? Math.round(P.noite * A.iluminada * 10) / 10 : 0;
    return { P, nome: k < .5 ? p0 : p1, chave: p0 + '>' + p1 + ':' + k + ';' + P.solXY + ';' + P.luaXY + ';' + P.lua, A };
  }
  function periodoAgora(d) { return paletaAgora(d).nome; }
  const CLIMAS = {
    limpo: { cob: .06, esc: 0, cinza: 0, nevoa: 0, chuva: 0 },
    poucas: { cob: .3, esc: 0, cinza: 0, nevoa: 0, chuva: 0 },
    nublado: { cob: .72, esc: .35, cinza: .45, nevoa: .15, chuva: 0 },
    neblina: { cob: .5, esc: .15, cinza: .65, nevoa: 1, chuva: 0 },
    garoa: { cob: .98, esc: .5, cinza: .7, nevoa: .3, chuva: .5 },
    chuva: { cob: 1.1, esc: .72, cinza: .82, nevoa: .35, chuva: 1 },
    tempestade: { cob: 1.25, esc: .95, cinza: .75, nevoa: .3, chuva: 1, raios: true },
  };
  /** Clima de verdade (Open-Meteo, se ligado) -> tipo de céu. Sem clima: poucas nuvens. */
  function climaAgoraTipo() {
    const k = typeof climaAgora !== 'undefined' && climaAgora && eu.clima?.ligado ? Number(climaAgora.codigo) : null;
    if (k == null) return 'poucas';
    if (k === 0) return 'limpo';
    if (k <= 2) return 'poucas';
    if (k === 3) return 'nublado';
    if (k === 45 || k === 48) return 'neblina';
    if (k >= 95) return 'tempestade';
    if (k >= 51 && k <= 57) return 'garoa';
    if (k >= 58) return 'chuva';
    return 'nublado';
  }

  // ------------------------------------------------------------ desenhar uma vez
  /** modo 0: céu (larg × alt); modo 1: nuvens numa faixa de L telas, começando "desl" telas à direita */
  /** Sem placa de vídeo (desenho por software): nuvens com menos passos. */
  /** Pinta o céu (modo 0) ou as nuvens (modo 1) num canvas. Roda também dentro do worker: só usa o que recebe (e VERT/FRAG). */
  function pintarCeu(cv, o) {
    const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: true, alpha: o.modo === 1 });
    if (!gl) return false;
    const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const { P, C, larg, alt, modo, L, desl } = o;
    // tempo fechado: o céu puxa para o cinza (e escurece um pouco)
    const cinza = (x, k, esc = 0) => { const m = (x[0] + x[1] + x[2]) / 3; return x.map((v) => (v + (m - v) * k) * (1 - esc)); };
    const u = (n) => gl.getUniformLocation(pr, n);
    const ri = gl.getExtension('WEBGL_debug_renderer_info');
    const placa = ri ? gl.getParameter(ri.UNMASKED_RENDERER_WEBGL) : '';
    const fraca = /swiftshader|llvmpipe|software|basic render/i.test(placa); // sem placa: nuvens com menos passos
    o.placa = placa;
    gl.uniform2f(u('R'), cv.width, alt); gl.uniform2f(u('T'), larg, alt);
    gl.uniform1f(u('modo'), modo); gl.uniform1f(u('L'), L); gl.uniform1f(u('desl'), desl);
    gl.uniform1f(u('S'), o.semente); gl.uniform1f(u('ev'), o.forma); gl.uniform1f(u('escT'), o.escT); gl.uniform1f(u('px'), o.px);
    gl.uniform3fv(u('zen'), cinza(P.zen, C.cinza, C.esc * .12));
    gl.uniform3fv(u('hor'), cinza(P.hor, C.cinza * .8, C.esc * .08));
    gl.uniform3fv(u('solCor'), cinza(P.sol, C.cinza * .5));
    gl.uniform3fv(u('nClara'), cinza(P.nClara, C.cinza * .5, C.esc * .5));
    gl.uniform3fv(u('nEscura'), cinza(P.nEscura, C.cinza * .4, C.esc * .55));
    gl.uniform2f(u('sol'), P.solXY[0], P.solXY[1]); gl.uniform2f(u('luaXY'), P.luaXY[0], P.luaXY[1]);
    gl.uniform1f(u('cob'), C.cob); gl.uniform1f(u('esc'), C.esc);
    gl.uniform1f(u('noite'), P.noite); gl.uniform1f(u('lua'), P.lua); gl.uniform1f(u('altoSol'), P.alto);
    gl.uniform1f(u('nevoa'), C.nevoa); gl.uniform1f(u('chuva'), C.chuva);
    gl.uniform1f(u('qual'), fraca ? 0 : 1);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    // as nuvens de volume pesam: desenha em faixas, cada uma um comando curto (a placa não trava esperando um só enorme)
    const faixas = modo === 1 ? 32 : 1; // faixas curtas: a placa não engasga (nem um jogo aberto)
    gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < faixas; i++) {
      const y0 = Math.floor(alt * i / faixas), y1 = Math.floor(alt * (i + 1) / faixas);
      gl.scissor(0, y0, cv.width, y1 - y0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
    }
    return true;
  }
  // o desenho (montar o shader leva ~1 s na primeira vez) roda num worker: a janela não trava ao ligar o céu
  let trabalhador = null, pedidos = new Map(), nPedido = 0, placaVista = false;
  function worker() {
    if (trabalhador !== null) return trabalhador;
    try {
      const src = `'use strict'; const VERT = ${JSON.stringify(VERT)}, FRAG = ${JSON.stringify(FRAG)}; ${pintarCeu.toString()}
onmessage = async (e) => { const o = e.data, t0 = performance.now(); try { const cv = new OffscreenCanvas(Math.round(o.larg * o.L), o.alt);
  if (!pintarCeu(cv, o)) throw new Error('sem webgl'); const blob = await cv.convertToBlob({ type: 'image/png' });
  cv.getContext('webgl').getExtension('WEBGL_lose_context')?.loseContext(); postMessage({ id: o.id, blob, placa: o.placa, ms: Math.round(performance.now() - t0), modo: o.modo }); } catch (err) { postMessage({ id: o.id, erro: String(err.message || err) }); } };`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      trabalhador = new Worker(url);
      trabalhador.onmessage = (e) => { const p = pedidos.get(e.data.id); pedidos.delete(e.data.id); if (e.data.erro) p?.falhou(new Error(e.data.erro)); else { if (e.data.placa && !placaVista) { placaVista = true; registrar('info', 'céu desenhado por: ' + e.data.placa); } if (e.data.modo === 1) registrar('info', 'nuvens em ' + e.data.ms + ' ms'); p?.ok(URL.createObjectURL(e.data.blob)); } };
      // o worker caiu (placa reiniciada, erro sem resposta): os pedidos falham na hora e o céu passa a ser desenhado aqui.
      // Sem isso, o pedido ficava esperando para sempre e o céu nunca mais trocava.
      trabalhador.onerror = (e) => { e.preventDefault?.(); desistirDoWorker('erro ' + (e.message || '')); };
    } catch (e) { registrar('aviso', 'céu sem worker: ' + e.message); trabalhador = false; }
    return trabalhador;
  }
  function desistirDoWorker(motivo) {
    if (!trabalhador) return;
    registrar('aviso', 'céu: worker parou (' + motivo + ')');
    try { trabalhador.terminate(); } catch {}
    trabalhador = false;
    // tenta de novo daqui a 5 min (uma placa que reiniciou no meio do jogo deixava todo desenho pesado na tela até fechar o app)
    setTimeout(() => { if (trabalhador === false) trabalhador = null; }, 300000);
    for (const p of pedidos.values()) p.falhou(new Error(motivo));
    pedidos.clear();
  }
  /** modo 0: céu (larg × alt); modo 1: nuvens numa faixa de L telas, começando "desl" telas à direita. Devolve a URL da imagem. */
  async function desenhar(periodo, clima, larg, alt, modo = 0, L = 1, desl = 0) {
    const raiz = document.documentElement;
    const o = { P: typeof periodo === 'string' ? numerica(PERIODOS[periodo]) : periodo, C: CLIMAS[clima], larg, alt, modo, L, desl, semente, forma,
      escT: 0, px: Math.max(1, larg / (innerWidth / 2)) };
    const w = worker();
    if (w) {
      try {
        return await new Promise((ok, falhou) => {
          o.id = ++nPedido;
          // nenhuma resposta em 25 s (placa travada): desiste do worker e segue sem ele
          const t = setTimeout(() => { if (pedidos.has(o.id)) desistirDoWorker('sem resposta'); }, 25000);
          pedidos.set(o.id, { ok: (v) => { clearTimeout(t); ok(v); }, falhou: (e) => { clearTimeout(t); falhou(e); } });
          w.postMessage(o);
        });
      }
      catch (e) { desistirDoWorker(e.message); } // sem WebGL no worker: fecha o worker e desenha aqui mesmo
    }
    const cv = document.createElement('canvas'); cv.width = Math.round(larg * L); cv.height = alt;
    return pintarCeu(cv, o) ? paraUrl(cv) : null;
  }

  function montar() {
    if (caixa) return;
    caixa = el('div', 'ceu-fundo'); caixa.setAttribute('aria-hidden', 'true');
    imagem = el('div', 'ceu-camada');   // céu: imagens que trocam com fade
    nuvens = el('div', 'ceu-nuvens');   // faixa que desliza, com as imagens de nuvens dentro (também com fade)
    chuvaCv = el('canvas', 'ceu-chuva');
    raioCv = el('canvas', 'ceu-raio');
    clarao = el('div', 'ceu-clarao');
    brilhoCv = el('canvas', 'ceu-brilho');     // brilho do sol (de vez em quando)
    estrelasCv = el('canvas', 'ceu-estrelas'); // estrelas que cintilam e estrela cadente
    vooCv = el('canvas', 'ceu-voo');           // passarinhos e avião (atrás das nuvens)
    arcoCv = el('canvas', 'ceu-arco');         // arco-íris depois da chuva
    nevoaCv = el('canvas', 'ceu-nevoa');       // névoa passando embaixo
    astrosDiv = el('div', 'ceu-astros');       // disco do sol e a lua (com fase), por cima do céu e atrás das nuvens
    solCv = el('canvas', 'ceu-sol'); luaCv = el('canvas', 'ceu-lua'); astrosDiv.append(solCv, luaCv);
    caixa.append(imagem, estrelasCv, astrosDiv, arcoCv, vooCv, nuvens, nevoaCv, brilhoCv, raioCv, clarao, chuvaCv);
    document.body.prepend(caixa);
  }

  const escala = () => Math.min(devicePixelRatio || 1, 2560 / innerWidth);
  function tamanhos() {
    const k = escala();
    return { larg: Math.max(320, Math.round(innerWidth * k)), alt: Math.max(180, Math.round(innerHeight * k)),
      nl: Math.max(320, Math.round(innerWidth * k)), na: Math.max(180, Math.round(innerHeight * k)) }; // nuvens em resolução cheia (em 3/4 saíam borradas)
  }
  /** Canvas em resolução cheia, desenhado nas mesmas medidas de antes (meia tela): devolve [g, W, H, s]. */
  function nitido(cv) {
    const k = escala(); cv.width = Math.round(innerWidth * k); cv.height = Math.round(innerHeight * k);
    const W = Math.round(innerWidth / 2), H = Math.round(innerHeight / 2), s = cv.width / W;
    const g = cv.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0);
    return [g, W, H, s];
  }

  // um desenho por vez: chamadas no meio (aparência mudando, minuto virando) esperam e viram uma só no fim
  let desenhando = null, deNovo = false, forcarDeNovo = false;
  function atualizar(forcar = false) {
    if (desenhando) { deNovo = true; forcarDeNovo ||= forcar; return desenhando; }
    desenhando = atualizarJa(forcar).finally(() => {
      desenhando = null;
      if (deNovo) { const f = forcarDeNovo; deNovo = forcarDeNovo = false; atualizar(f); }
    });
    return desenhando;
  }
  async function atualizarJa(forcar = false) {
    // escondida (na bandeja, minimizada): o tamanho da janela é falso e o céu sairia esticado; desenha quando voltar
    if (!ligado || !tamanhoBom()) return;
    montar();
    const pal = paletaAgora(null, true), clima = climaAgoraTipo();
    const tam = tamanhos(), { larg, alt } = tam;
    const chave = [pal.chave, clima, larg, alt, semente, document.documentElement.dataset.tema, document.documentElement.classList.contains('tema-vivo')].join('|');
    caixa.dataset.clima = clima; caixa.dataset.periodo = pal.nome;
    const mudou = chave !== chaveAtual || forcar;
    let soAstros = false;
    if (mudou) {
      let url = null;
      try { url = await desenhar(pal.P, clima, larg, alt); } catch (e) { registrar('aviso', 'céu: ' + e.message); }
      if (!url) { desligarTudo(); return; }
      if (!ligado || !caixa) { URL.revokeObjectURL(url); return; } // desligou o Céu enquanto desenhava
      // só a janela mudou de tamanho: troca na hora; hora ou clima: fade de 6 s
      const soTamanho = base && chaveAtual.split('|')[0] === pal.chave && base.clima === clima && (base.larg !== larg || base.alt !== alt);
      // só o brilho do sol ou da lua andou: refaz o céu e deixa as nuvens (que são o desenho pesado)
      soAstros = !forcar && base && !soTamanho && chaveAtual.split('|')[0].split(';')[0] === pal.chave.split(';')[0] && base.clima === clima && base.larg === larg && base.alt === alt;
      chaveAtual = chave;
      base = { periodo: pal.P, clima, ...tam };
      // primeira vez (acabou de escolher o Céu): o céu entra já, sem esperar as nuvens, que são o desenho pesado
      const primeira = !imagem.childElementCount;
      if (primeira) await trocar(imagem, url, 'ceu-img', null, false);
      const nuv = soAstros ? null : await desenharNuvens(desl); // as nuvens continuam no mesmo lugar
      if (!ligado || !caixa) { if (!primeira) URL.revokeObjectURL(url); if (nuv?.url) URL.revokeObjectURL(nuv.url); return; }
      if (!primeira) await trocar(imagem, url, 'ceu-img', null, !soTamanho);
      if (!ligado || !nuvens) { if (nuv?.url) URL.revokeObjectURL(nuv.url); return; }
      if (nuv) await trocarNuvens(nuv.url, nuv.d, !soTamanho);
      if (!ligado) return;
      fazerFosco();
      mexer();
    }
    posicionarAstros(pal.A, clima);
    if (climaAntes !== clima) arcoCv.getAnimations().forEach((a) => a.cancel()); // o tempo mudou de novo: o arco some
    if (climaAntes && CLIMAS[climaAntes].chuva && !CLIMAS[clima].chuva && pal.P.alto > .3) arcoIris();
    climaAntes = clima;
    // estrelas, chuva e névoa só recomeçam quando algo mudou (senão, a cada minuto, pulavam de lugar)
    // (só o sol ou a lua andando não conta: as estrelas sorteavam lugares novos a cada meia hora)
    if (mudou && !soAstros) { ligarChuva(CLIMAS[clima].chuva, !!CLIMAS[clima].raios); ligarEfeitos(); }
  }

  // ------------------------------------------------------------ sol e lua (camada própria)
  /** O disco do sol: núcleo claro, borda quente e um halo curto. Desenhado uma vez por tamanho e cor. */
  function pintarSol(R, cor) {
    const k = Math.min(2, devicePixelRatio || 1), L = Math.ceil(R * 6);
    solCv.width = solCv.height = Math.ceil(L * k); solCv.style.width = solCv.style.height = L + 'px';
    const g = solCv.getContext('2d'); g.scale(k, k);
    const m = L / 2, [r, gg, b] = cor.map((v) => Math.round(Math.min(1, v * 1.15 + .12) * 255));
    let gr = g.createRadialGradient(m, m, R * .9, m, m, m);
    gr.addColorStop(0, `rgba(${r},${gg},${b},.5)`); gr.addColorStop(.25, `rgba(${r},${gg},${b},.14)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, L, L);
    gr = g.createRadialGradient(m - R * .2, m - R * .25, 0, m, m, R);
    gr.addColorStop(0, '#fffdf5'); gr.addColorStop(.6, `rgb(${Math.min(255, r + 20)},${Math.min(255, gg + 20)},${Math.min(255, b + 20)})`); gr.addColorStop(1, `rgb(${r},${gg},${b})`);
    g.fillStyle = gr; g.beginPath(); g.arc(m, m, R, 0, Math.PI * 2); g.fill();
  }
  /** A lua com a fase de hoje, pixel a pixel: uma esfera iluminada pelo sol na direção da fase, com o terminador curvo e
   *  macio (serrilhado de leve pelo relevo), mares e crateras fixos e a parte apagada quase sumindo (luz da Terra).
   *  O lado aceso fica sempre virado para o sol do desenho (que nasce à esquerda e se põe à direita, nos dois hemisférios:
   *  antes, no sul, a crescente do fim da tarde ficava acesa do lado contrário ao pôr do sol). Só redesenha quando a fase ou o tamanho muda. */
  function pixelsDaLua(N, R, fase, sul) {
  const out = new Uint8ClampedArray(N * N * 4), m = N / 2;
  const ang = 2 * Math.PI * fase, sx = Math.sin(ang), sz = -Math.cos(ang);
  // ruído de valor determinístico (mares e manchas iguais em toda fase)
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const ruido = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  const MARES = [[-.28, -.22, .34, .9], [.18, -.34, .24, .75], [.1, .08, .28, .85], [-.34, .26, .2, .6], [.4, .3, .15, .55], [-.05, -.05, .18, .5], [.34, -.05, .14, .5]];
  const CRAT = [[-.5, .52, .08], [.46, -.5, .07], [.08, .64, .1], [-.06, -.6, .06], [.62, .08, .06], [-.64, -.06, .05], [.22, .42, .05], [-.3, -.48, .045]];
  const liso = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const dx = (px + .5 - m) / R, dy = (py + .5 - m) / R, r2 = dx * dx + dy * dy, dist = Math.sqrt(r2) * R;
    const borda = Math.min(1, Math.max(0, R - dist + .5));
    if (borda <= 0) continue;
    const nz = Math.sqrt(Math.max(0, 1 - r2));
    // albedo: claro, mares escuros com borda irregular, crateras com aro claro
    let alb = .95 - .05 * ruido(dx * 9 + 3, dy * 9 + 7) - .04 * ruido(dx * 23, dy * 23);
    for (const [x, y, r, f] of MARES) {
      const d = Math.hypot(dx - x, dy - y) / r + (ruido(dx * 5 + x * 9, dy * 5 + y * 9) - .5) * .5 + (ruido(dx * 13 + 2, dy * 13 + 8) - .5) * .25;
      alb -= .2 * f * (1 - liso(.35, 1.15, d));
    }
    for (const [x, y, r] of CRAT) {
      const d = Math.hypot(dx - x, dy - y) / r;
      alb += .06 * (liso(.75, .95, d) - liso(1, 1.4, d)) - .035 * (1 - liso(.3, .85, d));
    }
    alb = Math.min(1, Math.max(.45, alb));
    // luz: esfera com o sol na direção da fase; terminador curvo e macio (mais largo perto da borda)
    const lam = dx * sx + nz * sz + (ruido(dx * 11 + 5, dy * 11 + 1) - .5) * .06 + (ruido(dx * 27, dy * 27) - .5) * .015; // relevo: o terminador fica serrilhado como na lua de verdade
    const luz = liso(-.1, .2, lam);
    const sombra = .55 + .45 * Math.pow(Math.max(0, lam), .35); // escurece um pouco perto do terminador
    const limbo = .86 + .14 * Math.pow(nz, .5);
    const v = alb * limbo * (luz * sombra);
    const terra = .09 * alb * (1 - luz); // luz da Terra no lado apagado
    const cor = [v * 252 + terra * 150, v * 248 + terra * 165, v * 236 + terra * 205];
    const a = Math.min(1, luz * 1.4 + .26) * borda;
    const i = (py * N + px) * 4;
    out[i] = cor[0] / Math.max(a, .001) * borda; out[i + 1] = cor[1] / Math.max(a, .001) * borda; out[i + 2] = cor[2] / Math.max(a, .001) * borda; out[i + 3] = a * 255;
  }
      return out;
  }
  function pintarLua(R, fase, sul) {
    const k = Math.min(2, devicePixelRatio || 1), L = Math.ceil(R * 2 + 4), N = Math.ceil(L * k);
    luaCv.width = luaCv.height = N; luaCv.style.width = luaCv.style.height = L + 'px';
    const g = luaCv.getContext('2d');
    g.putImageData(new ImageData(pixelsDaLua(N, R * k, fase, sul), N, N), 0, 0);
    const ilum = (1 - Math.cos(2 * Math.PI * fase)) / 2, m = N / 2;
    g.save(); g.globalCompositeOperation = 'destination-over';
    const gr = g.createRadialGradient(m, m, R * k * .9, m, m, m); gr.addColorStop(0, `rgba(210,225,255,${(.18 * ilum).toFixed(3)})`); gr.addColorStop(1, 'rgba(210,225,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, N, N); g.restore();
  }
  /** Põe o sol e a lua no lugar (a cada minuto; um passo de 1 px, sem animação contínua). */
  function posicionarAstros(A, clima) {
    if (!astrosDiv) return;
    const P = base?.periodo, aberto = Math.max(0, Math.min(1, 1 - (CLIMAS[clima]?.cob ?? .3)));
    const H = innerHeight, W = innerWidth;
    if (!A || !P) { solCv.style.opacity = luaCv.style.opacity = '0'; return; }
    // sol: aparece com ele acima do horizonte (e some aos poucos com nuvens)
    const Rs = Math.max(6, H * .022), corSol = P.sol;
    const chS = Rs.toFixed(1) + corSol.map((v) => v.toFixed(2)).join();
    if (chS !== solFeito) { solFeito = chS; pintarSol(Rs, corSol); }
    const ls = solCv.offsetWidth || Rs * 6;
    solCv.style.translate = `${(A.solXY[0] * W - ls / 2).toFixed(1)}px ${((1 - A.solXY[1]) * H - ls / 2).toFixed(1)}px`;
    solCv.style.opacity = (Math.min(1, Math.max(0, (A.solXY[1] + .01) / .03)) * aberto * (A.alto > 0 || A.solXY[1] > -.01 ? 1 : 0)).toFixed(2);
    // lua: de noite inteira; de dia, bem clarinha
    const Rl = Math.max(7, H * .032), chL = Rl.toFixed(1) + '|' + Math.round(A.fase * 60) + '|' + A.sul;
    if (chL !== luaFeita) { luaFeita = chL; pintarLua(Rl, A.fase, A.sul); }
    const ll = luaCv.offsetWidth || Rl * 2 + 4;
    luaCv.style.translate = `${(A.luaXY[0] * W - ll / 2).toFixed(1)}px ${((1 - A.luaXY[1]) * H - ll / 2).toFixed(1)}px`;
    const vis = A.luaAcima ? (.32 + .68 * Math.min(1, P.noite * 1.6)) * Math.min(1, A.luaXY[1] / .05) : 0;
    luaCv.style.opacity = (vis * aberto).toFixed(2);
  }

  /** Vidro fosco dos temas "vivos": o céu e as nuvens de agora, pequenos e borrados, viram o fundo dos painéis (CSS). */
  let urlFosco = null;
  async function fazerFosco() {
    const ceuDiv = imagem?.lastElementChild, nuv = nuvens?.lastElementChild;
    if (!ceuDiv?._url) return;
    const W = 400, H = Math.max(1, Math.round(W * innerHeight / innerWidth)), m = 24;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.filter = 'blur(9px) saturate(1.15)';
    const img = new Image(); img.src = ceuDiv._url; await img.decode().catch(() => {});
    g.drawImage(img, -m, -m, W + 2 * m, H + 2 * m); // um pouco maior: o borrão não escurece as bordas
    if (nuv?._bmp) g.drawImage(nuv._bmp, -m, -m, W + 2 * m, H + 2 * m);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .9));
    if (!blob || !ligado) return;
    const antes = urlFosco; urlFosco = URL.createObjectURL(blob);
    document.documentElement.style.setProperty('--ceu-fosco', `url(${urlFosco})`);
    if (antes) setTimeout(() => URL.revokeObjectURL(antes), 8000); // depois do fade
  }

  async function paraUrl(cv) {
    if (!cv) return null;
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    cv.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext(); // devolve a placa na hora
    return URL.createObjectURL(blob);
  }
  const espera = (url) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = url; });
  /** Põe uma imagem nova numa camada. Com fade (padrão): entra por cima da antiga em 6 s e a antiga sai. */
  async function trocar(caixaCamada, url, classe, d = null, fade = true, antes = null) {
    await espera(url);
    if (!ligado || !caixaCamada.isConnected) { URL.revokeObjectURL(url); return; } // desligou no meio
    antes?.(); // (no mesmo instante em que a imagem entra)
    const nova = el('div', classe);
    nova.style.backgroundImage = `url(${url})`;
    nova._url = url;
    if (d != null) nova._d = d;
    const antigas = [...caixaCamada.children];
    caixaCamada.append(nova);
    const fim = () => { for (const a of antigas) { a.remove(); URL.revokeObjectURL(a._url); } };
    if (fade && antigas.length && !UI.semMovimento()) {
      nova.style.opacity = '0';
      const an = nova.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 6000, easing: 'ease-in-out', fill: 'forwards' });
      an.onfinish = () => { nova.style.opacity = ''; an.cancel(); fim(); };
    } else fim();
  }
  /** Nuvens: cada imagem da faixa vira um canvas em meia resolução; a cada passo, redesenha só o recorte. */
  async function trocarNuvens(url, d, fade = true, antes = null, dur = 6000) {
    await espera(url);
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    URL.revokeObjectURL(url);
    if (!ligado || !nuvens) { bmp.close(); return; } // desligou no meio
    antes?.();
    const cv = el('canvas', 'ceu-nuvens-img');
    cv.width = bmp.width / FAIXA; cv.height = bmp.height;
    cv._bmp = bmp; cv._d = d;
    const antigas = [...nuvens.children];
    nuvens.append(cv);
    pintarNuvens(cv);
    const fim = () => { for (const a of antigas) { a._bmp?.close(); a.remove(); } };
    if (fade && !UI.semMovimento()) { // a primeira vez (sem nuvens antes) entra rápido
      cv.style.opacity = '0';
      const an = cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: antigas.length ? dur : 900, easing: 'ease-in-out', fill: 'forwards' });
      an.onfinish = () => { cv.style.opacity = ''; an.cancel(); fim(); };
    } else fim();
  }
  function pintarNuvens(cv) {
    const b = cv._bmp; if (!b) return;
    const g = cv.getContext('2d');
    const larg = b.width / FAIXA, sx = (px / innerWidth) * larg; // a faixa tem FAIXA telas; mostra uma tela a partir de px
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(b, sx, 0, larg, b.height, 0, 0, cv.width, cv.height);
  }
  async function desenharNuvens(d) {
    if (!base) return null;
    try { return { url: await desenhar(base.periodo, base.clima, base.nl, base.na, 1, FAIXA, d), d }; } catch (e) { registrar('aviso', 'nuvens: ' + e.message); return null; }
  }
  /** Sem movimento na tela: a cada 6 a 12 min as nuvens andam um pouco, trocando por baixo de um fade de 6 s
   *  (com chuva, o dobro). Enquanto o app fica escondido elas andam também, e na volta aparecem já em outro lugar. */
  let escondidoEm = 0;
  // deriva: as nuvens vão e voltam devagar (5% da tela em ~2 min, ~1 px/s); um passo a cada 0,5 s, não 60 por segundo (~0 de processador)
  let tDeriva = null;
  function deriva() {
    clearInterval(tDeriva);
    if (!ligado || !nuvens) return;
    tDeriva = setInterval(() => {
      if (!nuvens) return clearInterval(tDeriva);
      if (quieto()) return;
      nuvens.style.translate = (Math.sin(Date.now() / 40000) * 2.5).toFixed(3) + '% 0';
    }, 500);
  }
  function mexer() {
    clearTimeout(tMexe);
    deriva();
    if (!ligado || !nuvens) return;
    tMexe = setTimeout(() => { if (!quieto() && document.hasFocus()) andar(.06); mexer(); }, 240000 + Math.random() * 240000);
  }
  async function andar(quanto) {
    if (!base) return;
    const vento = ['chuva', 'tempestade', 'garoa'].includes(base.clima) ? 2 : 1;
    forma += .3;
    const n = await desenharNuvens(desl + quanto * vento);
    if (n) { desl = n.d; await trocarNuvens(n.url, n.d, true, null, 20000); fazerFosco(); }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { escondidoEm = Date.now(); return; }
    const fora = escondidoEm ? (Date.now() - escondidoEm) / 60000 : 0; // minutos escondido
    if (ligado && fora > 2) andar(Math.min(1, fora * .03));
  });

  // ------------------------------------------------------------ brilho do sol e estrelas
  // parado: escondido, modo calmo ou "Céu mexendo" desligado (o fundo fica como uma foto)
  const parado = () => typeof eu !== 'undefined' && fundoParado('ceu');
  const quieto = () => document.hidden || UI.semMovimento() || parado();
  /** Efeitos conforme a hora e o clima: de dia, sol aberto -> brilho de vez em quando; de noite, céu aberto -> estrelas. */
  function ligarEfeitos() {
    clearTimeout(tBrilho); clearTimeout(tEstrelas); geracaoEstrelas++; clearTimeout(tVoo); clearTimeout(tNevoa);
    if (!base || !brilhoCv) return;
    const P = base.periodo, C = CLIMAS[base.clima];
    estrelasCv.getContext('2d').clearRect(0, 0, innerWidth * 3, innerHeight * 3);
    if (P.alto > .5 && C.cob < .9) tBrilho = setTimeout(brilhoDoSol, 15000 + Math.random() * 30000);
    if (P.noite > .5 && C.cob < .75) estrelasCintilando(P.noite);
    if (P.noite < .5 && !C.chuva) agendarVoo();
    nevoaPassando(base.clima === 'neblina' || base.clima === 'garoa', !!C.chuva);
  }
  /** Raios do sol e reflexos de lente: desenhados uma vez, entram e saem pela opacidade (sem animar quadro a quadro). */
  function brilhoDoSol() {
    if (!ligado || !base) return;
    if (!quieto() && document.hasFocus()) { // atrás de um jogo, ninguém vê o brilho
      const [g, W, H, s] = nitido(brilhoCv);
      g.clearRect(0, 0, W, H);
      const P = base.periodo, sx = P.solXY[0] * W, sy = (1 - P.solXY[1]) * H, R = Math.hypot(W, H);
      g.globalCompositeOperation = 'lighter';
      // halo
      let gr = g.createRadialGradient(sx, sy, 0, sx, sy, R * .35);
      gr.addColorStop(0, 'rgba(255,250,230,.6)'); gr.addColorStop(.3, 'rgba(255,240,200,.16)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      /* (sem raios: desenhados à mão pareciam artificiais)
      const n = 14, giro = Math.random() * Math.PI;
      for (let i = 0; i < n; i++) {
        const a = giro + (i / n) * Math.PI * 2 + (Math.random() - .5) * .2, comp = R * (.18 + Math.random() * .3), larg = .012 + Math.random() * .02;
        const lr = g.createLinearGradient(0, 0, Math.cos(a) * comp, Math.sin(a) * comp);
        lr.addColorStop(0, 'rgba(255,248,225,.5)'); lr.addColorStop(1, 'rgba(255,248,225,0)');
        g.fillStyle = lr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, comp, a - larg, a + larg); g.closePath(); g.fill();
      }
      g.restore(); */
      // feixes de luz largos e borrados (entre as nuvens), do sol para o meio da tela
      const meio = Math.atan2(H / 2 - sy, W / 2 - sx);
      g.filter = `blur(${Math.round(W / 90 * s)}px)`; // (o desfoque não segue a escala)
      for (let i = 0; i < 7; i++) {
        const a = meio + (i - 3) * .14 + (Math.random() - .5) * .06, l = R * (.55 + Math.random() * .35), lg = .02 + Math.random() * .03;
        const lr = g.createLinearGradient(sx, sy, sx + Math.cos(a) * l, sy + Math.sin(a) * l);
        lr.addColorStop(0, 'rgba(255,248,225,.28)'); lr.addColorStop(1, 'rgba(255,248,225,0)');
        g.fillStyle = lr; g.beginPath(); g.moveTo(sx, sy);
        g.lineTo(sx + Math.cos(a - lg) * l, sy + Math.sin(a - lg) * l); g.lineTo(sx + Math.cos(a + lg) * l, sy + Math.sin(a + lg) * l); g.fill();
      }
      g.filter = 'none';
      // reflexos de lente: na linha do sol para o centro da tela
      const cx = W / 2, cy = H / 2;
      for (const [k, raio, cor] of [[.55, R * .016, 'rgba(180,220,255,.1)'], [.95, R * .04, 'rgba(200,255,220,.05)'], [1.3, R * .025, 'rgba(255,210,170,.08)']]) {
        const x = sx + (cx - sx) * k, y = sy + (cy - sy) * k;
        const rg = g.createRadialGradient(x, y, raio * .2, x, y, raio);
        rg.addColorStop(0, cor); rg.addColorStop(.8, cor); rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, raio, 0, Math.PI * 2); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      const cv = brilhoCv, an = cv.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .6, offset: .45 }, { opacity: .95, offset: .7 }, { opacity: 0 }], { duration: 18000, easing: 'ease-in-out' });
      an.onfinish = () => { if (!cv.getAnimations().length) cv.width = cv.height = 0; }; // apagado: solta a memória da tela inteira
    }
    tBrilho = setTimeout(brilhoDoSol, 240000 + Math.random() * 240000); // de 4 a 8 min: o brilho de 18 s compõe a tela inteira a 60 qps
  }
  /** Desenhos feitos uma vez: o ponto (miolo + halo suave) e o brilho (halo + 4 raios que afinam até sumir, como numa foto). */
  let pontoSp = null, brilhoSp = null, cintilarJa = null;
  function sprites() {
    if (pontoSp) return;
    const tela = (T) => { const c = document.createElement('canvas'); c.width = c.height = T; return [c, c.getContext('2d'), T / 2]; };
    let [c, g, m] = tela(32);
    let gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(240,245,255,.9)'); gr.addColorStop(.45, 'rgba(200,215,255,.22)'); gr.addColorStop(1, 'rgba(200,215,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); pontoSp = c;
    [c, g, m] = tela(128);
    gr = g.createRadialGradient(m, m, 0, m, m, m * .42);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.1, 'rgba(240,246,255,.8)'); gr.addColorStop(.35, 'rgba(185,205,255,.2)'); gr.addColorStop(1, 'rgba(185,205,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const raio = (ang, comp, larg, a) => {
      g.save(); g.translate(m, m); g.rotate(ang);
      const lr = g.createLinearGradient(0, 0, comp, 0);
      lr.addColorStop(0, `rgba(245,248,255,${a})`); lr.addColorStop(.35, `rgba(220,232,255,${a * .45})`); lr.addColorStop(1, 'rgba(220,232,255,0)');
      g.fillStyle = lr; g.beginPath(); g.moveTo(0, -larg); g.lineTo(comp, 0); g.lineTo(0, larg); g.closePath(); g.fill();
      g.restore();
    };
    for (let i = 0; i < 4; i++) raio(i * Math.PI / 2, m * .98, 1.8, .95);           // cruz principal, comprida
    for (let i = 0; i < 4; i++) raio(Math.PI / 4 + i * Math.PI / 2, m * .38, 1.1, .4); // diagonais curtinhas
    brilhoSp = c;
  }
  /** Estrelas vivas: cada uma respira devagar e de leve (4 qps); de vez em quando UMA estrela brilha de verdade,
   *  com raios que crescem e somem em 2,4 s (só aí anima a 30 qps). E, às vezes, uma cadente. */
  function estrelasCintilando(forca) {
    sprites();
    const [g, W, H] = nitido(estrelasCv);
    const CORES = ['255,255,255', '225,235,255', '255,244,225'];
    cintilantes = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.pow(Math.random(), 1.5) * H * .75, r: .45 + Math.pow(Math.random(), 2) * 1.3, b: .45 + Math.random() * .55, f: .25 + Math.random() * .9, fase: Math.random() * 7, cor: CORES[Math.floor(Math.random() * 3)] }));
    const fortes = cintilantes.filter((s) => s.r > 1);
    let proxCadente = performance.now() + 40000 + Math.random() * 80000, cadente = null;
    const minha = ++geracaoEstrelas; // um laço antigo (com a cadente passando) não continua junto com o novo
    let proxBrilho = performance.now() + 2000 + Math.random() * 4000, brilho = null;
    cintilarJa = () => { const s = fortes[0]; brilho = { s, ini: performance.now(), giro: 0 }; return [s.x * 2, s.y * 2]; }; // (testes)
    let feitoParado = false;
    const quadro = () => {
      if (minha !== geracaoEstrelas) return;
      if (!ligado || estrelasCv !== caixa?.querySelector('.ceu-estrelas')) return;
      // parado (escondido, modo calmo ou céu sem movimento): desenha uma vez e só confere a cada 2 s, sem redesenhar
      const q = quieto();
      if (q && feitoParado && !brilho && !cadente) { tEstrelas = setTimeout(quadro, 2000); return; }
      feitoParado = q;
      const agora = performance.now(), t = agora / 1000;
      g.clearRect(0, 0, W, H);
      for (const s of cintilantes) {
        g.globalAlpha = forca * s.b * (.78 + .22 * Math.sin(t * s.f + s.fase));
        const d = s.r * 5; g.drawImage(pontoSp, s.x - d / 2, s.y - d / 2, d, d);
      }
      if (!quieto() && document.hasFocus() && !brilho && fortes.length && agora > proxBrilho) { // atrás de um jogo, ninguém vê
        brilho = { s: fortes[Math.floor(Math.random() * fortes.length)], ini: agora, giro: (Math.random() - .5) * .3 };
        proxBrilho = agora + 4000 + Math.random() * 7000;
      }
      if (brilho) {
        const p = (agora - brilho.ini) / 2400;
        if (p >= 1) brilho = null;
        else {
          const env = Math.pow(Math.sin(Math.PI * p), 2), s = brilho.s, d = s.r * (16 + 14 * env);
          g.save(); g.globalAlpha = forca * env; g.translate(s.x, s.y); g.rotate(brilho.giro + p * .2);
          g.drawImage(brilhoSp, -d / 2, -d / 2, d, d); g.restore();
        }
      }
      g.globalAlpha = 1;
      if (!quieto() && !cadente && agora > proxCadente) {
        cadente = { x: W * (.2 + Math.random() * .6), y: H * (.05 + Math.random() * .25), ang: .35 + Math.random() * .4, ini: agora };
        proxCadente = agora + 60000 + Math.random() * 120000;
      }
      if (cadente) {
        // a cadente anima a 60 qps só durante o 0,8 s em que passa
        const p = (agora - cadente.ini) / 800;
        if (p >= 1) cadente = null;
        else {
          const d = p * W * .25, x = cadente.x + Math.cos(cadente.ang) * d, y = cadente.y + Math.sin(cadente.ang) * d;
          const lr = g.createLinearGradient(x, y, x - Math.cos(cadente.ang) * 40, y - Math.sin(cadente.ang) * 40);
          lr.addColorStop(0, `rgba(255,255,255,${1 - p})`); lr.addColorStop(1, 'rgba(255,255,255,0)');
          g.strokeStyle = lr; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(cadente.ang) * 40, y - Math.sin(cadente.ang) * 40); g.stroke();
          tEstrelas = requestAnimationFrame(quadro); return;
        }
      }
      tEstrelas = setTimeout(quadro, quieto() ? 2000 : brilho ? 33 : document.hasFocus() ? 250 : 1000);
    };
    quadro();
  }
  /** C2: de 4 em 4 a 9 min, um bando de passarinhos ou um avião alto com rastro. Anima (30 qps) só enquanto passa. */
  function agendarVoo() {
    clearTimeout(tVoo);
    tVoo = setTimeout(() => { if (!quieto() && document.hasFocus()) voo(Math.random() < .6 ? 'bando' : 'aviao'); agendarVoo(); }, 240000 + Math.random() * 300000);
  }
  function voo(tipo) {
    if (!vooCv || !base) return;
    const [g, W, H] = nitido(vooCv), dur = tipo === 'bando' ? 14000 : 24000, ini = performance.now();
    const daEsq = Math.random() < .5, y0 = H * (tipo === 'bando' ? .25 + Math.random() * .3 : .08 + Math.random() * .15);
    const bando = Array.from({ length: 4 + Math.floor(Math.random() * 4) }, (_, i) => ({ dx: -i * 9 - Math.random() * 6, dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 4 + Math.random() * 3, fase: Math.random() * 6 }));
    const rastro = [];
    const quadro = (agora) => {
      const p = (agora - ini) / dur;
      g.clearRect(0, 0, W, H);
      if (p >= 1 || !ligado) { if (vooCv === g.canvas) g.canvas.width = g.canvas.height = 0; return; } // passou: solta a memória
      const x = daEsq ? -60 + p * (W + 120) : W + 60 - p * (W + 120), dir = daEsq ? 1 : -1;
      if (tipo === 'bando') {
        const y = y0 + Math.sin(p * 7) * 5;
        g.strokeStyle = 'rgba(25,35,55,.6)'; g.lineWidth = 1;
        for (const b of bando) {
          const bx = x + b.dx * dir, by = y + b.dy, bat = Math.sin(agora / 70 + b.fase) * 2.2;
          g.beginPath(); g.moveTo(bx - 4, by - bat); g.quadraticCurveTo(bx - 1.5, by, bx, by + .8); g.quadraticCurveTo(bx + 1.5, by, bx + 4, by - bat); g.stroke();
        }
      } else {
        const y = y0 - p * H * .05;
        rastro.push([x, y, agora]);
        while (rastro.length && agora - rastro[0][2] > 9000) rastro.shift();
        g.lineCap = 'round';
        for (let i = 1; i < rastro.length; i++) {
          const [ax, ay, at] = rastro[i - 1], [bx, by] = rastro[i], idade = (agora - at) / 9000;
          g.strokeStyle = `rgba(255,255,255,${.55 * (1 - idade)})`; g.lineWidth = 1 + idade * 2.5;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        }
        g.fillStyle = 'rgba(235,240,248,.9)'; g.beginPath(); g.arc(x, y, 1.1, 0, 7); g.fill();
      }
      setTimeout(() => requestAnimationFrame(quadro), 25); // ~30 qps
    };
    requestAnimationFrame(quadro);
  }
  /** C3: arco-íris do lado oposto ao sol, desenhado uma vez; aparece por uns 4 min e some. */
  function arcoIris() {
    if (!arcoCv || !base || UI.semMovimento()) return;
    const [g, W, H, s] = nitido(arcoCv), cx = (1 - base.periodo.solXY[0]) * W, cy = H * 1.3, R0 = H * 1.05, faixa = H / 70;
    g.clearRect(0, 0, W, H); g.filter = `blur(${Math.max(1, Math.round(faixa * .6 * s))}px)`;
    ['255,80,80', '255,165,60', '255,235,90', '110,215,110', '80,160,255', '120,100,230', '170,90,210'].forEach((c, i) => {
      g.strokeStyle = `rgba(${c},.22)`; g.lineWidth = faixa * 1.2; g.beginPath(); g.arc(cx, cy, R0 - i * faixa, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    });
    g.filter = 'none';
    arcoCv.animate([{ opacity: 0, easing: 'ease-in-out' }, { opacity: 1, offset: .05 }, { opacity: 1, offset: .85, easing: 'ease-in-out' }, { opacity: 0 }], { duration: 240000 });
  }
  /** D2: faixas de névoa bem leves passando embaixo (neblina e garoa), a 8 qps em meia resolução.
   *  Com chuva, anda no mesmo quadro dela (uma animação só). */
  let passoNevoa = null;
  function nevoaPassando(sim, comChuva) {
    clearTimeout(tNevoa); passoNevoa = null;
    if (!nevoaCv) return;
    const g = nevoaCv.getContext('2d');
    if (!sim) { g.clearRect(0, 0, nevoaCv.width, nevoaCv.height); return; }
    const W = nevoaCv.width = Math.round(innerWidth / 2), H = nevoaCv.height = Math.round(innerHeight / 2);
    // textura da névoa: manchas borradas numa faixa com o dobro da largura da tela, feita uma vez
    const tx = document.createElement('canvas'); tx.width = W * 2; tx.height = Math.round(H * .45);
    const tg = tx.getContext('2d'), hor = base.periodo.hor.map((v) => Math.round((v * .5 + .43) * 255)).join(',');
    tg.filter = `blur(${Math.round(H / 25)}px)`;
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * tx.width, y = tx.height * (.35 + Math.random() * .5), rx = W * (.08 + Math.random() * .14), ry = tx.height * (.1 + Math.random() * .15);
      tg.fillStyle = `rgba(${hor},${.12 + Math.random() * .16})`;
      for (const dx of [0, tx.width, -tx.width]) { tg.beginPath(); tg.ellipse(x + dx, y, rx, ry, 0, 0, 7); tg.fill(); } // emenda sem corte
    }
    let x = 0, antes = performance.now();
    let feitoParado = false; // parada, a névoa não muda: desenha uma vez e espera
    const passo = () => {
      const agora = performance.now(), q = quieto();
      if (q && feitoParado) { antes = agora; return; }
      feitoParado = q;
      if (!q) x = (x + (agora - antes) * W / 240000) % tx.width; // atravessa a tela em 4 min
      antes = agora;
      g.clearRect(0, 0, W, H);
      g.drawImage(tx, -x, H - tx.height); g.drawImage(tx, tx.width - x, H - tx.height);
    };
    passo();
    if (comChuva) { passoNevoa = passo; return; }
    const quadro = () => { if (!ligado || !nevoaCv) return; passo(); tNevoa = setTimeout(quadro, quieto() ? 2000 : 125); };
    quadro();
  }

  // ------------------------------------------------------------ A1: as nuvens seguem o mouse (como as bolhas)
  let tMouse = 0;
  addEventListener('mousemove', (e) => {
    if (!ligado || !nuvens || UI.semMovimento() || parado() || performance.now() - tMouse < 120) return;
    tMouse = performance.now();
    const mx = e.clientX / innerWidth - .5, my = e.clientY / innerHeight - .5;
    nuvens.style.transform = `translate(${-mx * 36}px, ${-my * 12}px) scale(1.09)`; // perto: mexe mais (e sobra borda para a deriva)
    for (const c of [estrelasCv, astrosDiv, vooCv, arcoCv]) if (c) c.style.transform = `translate(${-mx * 10}px, ${-my * 4}px) scale(1.02)`; // longe
  }, { passive: true });

  // ------------------------------------------------------------ chuva e raios
  /** Chuva: três camadas (longe, meio, perto) com traços que somem na cauda, todos no mesmo ângulo do vento.
   *  Os traços e as gotas do vidro são desenhados uma vez (sprites) e só carimbados a cada quadro (~15 qps). */
  function spritesChuva(s) {
    const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const g = c.getContext('2d'); g.scale(s, s); return [c, g]; };
    const tracos = [[10, .7, .2], [17, 1, .3], [28, 1.4, .42]].map(([comp, larg, a]) => {
      const [c, g] = tela(larg + 2, comp);
      const lr = g.createLinearGradient(0, 0, 0, comp);
      lr.addColorStop(0, 'rgba(225,235,250,0)'); lr.addColorStop(.75, `rgba(232,240,252,${a})`); lr.addColorStop(1, `rgba(245,250,255,${a * .6})`);
      g.fillStyle = lr; g.beginPath(); g.roundRect(1, 0, larg, comp, larg / 2); g.fill();
      return { c, comp, larg };
    });
    // gota no vidro: borda clara (o céu refletido), sombra embaixo, miolo quase transparente e um brilho pequeno
    const R = 16, [c, g] = tela(R * 2 + 4, R * 2 + 6), cx = R + 2, cy = R + 2;
    let gr = g.createRadialGradient(cx, cy + 2.5, R * .5, cx, cy + 2.5, R + 1);
    gr.addColorStop(0, 'rgba(10,20,40,0)'); gr.addColorStop(.8, 'rgba(10,20,40,.16)'); gr.addColorStop(1, 'rgba(10,20,40,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy + 2.5, R + 1, 0, 7); g.fill();
    gr = g.createRadialGradient(cx, cy - R * .25, R * .2, cx, cy, R);
    gr.addColorStop(0, 'rgba(255,255,255,.04)'); gr.addColorStop(.7, 'rgba(235,244,255,.1)'); gr.addColorStop(.92, 'rgba(240,247,255,.42)'); gr.addColorStop(1, 'rgba(240,247,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    gr = g.createLinearGradient(0, cy, 0, cy + R); // embaixo, a luz atravessa e acende a borda
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.3)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * .86, .15 * Math.PI, .85 * Math.PI); g.lineTo(cx, cy); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(cx - R * .35, cy - R * .4, R * .2, R * .12, -.6, 0, 7); g.fill();
    return { tracos, gota: { c, R, cx, cy } };
  }
  function ligarChuva(forca, raios) {
    clearTimeout(tChuva); clearTimeout(tRaio);
    if (!forca) { chuvaCv.getContext('2d').clearRect(0, 0, chuvaCv.width, chuvaCv.height); gotas = []; vidro = []; return; }
    const [g, W, H, s] = nitido(chuvaCv);
    const sp = spritesChuva(s), ANG = .13; // vento: a chuva cai um pouco inclinada
    const n = Math.round((W * H) / 1500 * forca);
    gotas = Array.from({ length: n }, () => novaGota(W, H, true));
    vidro = Array.from({ length: Math.round(W * H / 16000 * forca) }, () => novaGotaVidro(W, H));
    let feitoParado = false;
    const quadro = () => {
      const anda = !quieto();
      if (!anda && feitoParado) { tChuva = setTimeout(quadro, 1000); return; } // parada, a imagem é a mesma: não redesenha
      feitoParado = !anda;
      g.setTransform(s, 0, 0, s, 0, 0);
      g.clearRect(0, 0, W, H);
      if (!parado()) { // "Céu mexendo" desligado: sem chuva caindo parada no ar
        g.save(); g.translate(W / 2, H / 2); g.rotate(ANG); g.translate(-W / 2, -H / 2);
        for (const q of gotas) {
          const t = sp.tracos[q.camada];
          g.globalAlpha = q.a; g.drawImage(t.c, q.x, q.y, t.larg + 2, t.comp);
          if (anda) { q.y += q.v; if (q.y > H + 40) Object.assign(q, novaGota(W, H, false)); }
        }
        g.restore(); g.globalAlpha = 1;
      }
      passoNevoa?.();
      // gotas grudadas no vidro; de vez em quando uma escorre e deixa um rastro molhado
      const { c: gc, R, cx, cy } = sp.gota;
      for (const q of vidro) {
        if (anda) {
          if (!q.v && Math.random() < .0012) q.v = .4 + Math.random() * .7;
          if (q.v) { q.y += q.v; q.x += Math.sin(q.y * .08) * .15; q.rastro = Math.min(46, (q.rastro || 0) + q.v); }
          if (q.y > H + 10) Object.assign(q, novaGotaVidro(W, H, true));
        }
        if (q.rastro) {
          const lr = g.createLinearGradient(0, q.y - q.r, 0, q.y - q.r - q.rastro);
          lr.addColorStop(0, 'rgba(235,244,255,.2)'); lr.addColorStop(1, 'rgba(235,244,255,0)');
          g.fillStyle = lr; g.fillRect(q.x - q.r * .28, q.y - q.r - q.rastro, q.r * .56, q.rastro);
        }
        const k = q.r / R, alonga = q.v ? 1.2 : 1;
        g.drawImage(gc, q.x - cx * k, q.y - cy * k * alonga, gc.width / s * k, gc.height / s * k * alonga);
      }
      tChuva = setTimeout(quadro, !anda ? 1000 : document.hasFocus() ? 66 : 200); // ~15 qps; atrás de outra janela (jogo), 5 qps; parada, confere de novo depois
    };
    quadro();
    if (raios) agendarRaio();
  }
  function novaGota(W, H, qualquer) {
    const camada = Math.random() < .5 ? 0 : Math.random() < .65 ? 1 : 2;
    return { camada, x: -W * .2 + Math.random() * W * 1.4, y: qualquer ? Math.random() * H : -40 - Math.random() * 60,
      v: [6, 10, 15][camada] + Math.random() * 3, a: .55 + Math.random() * .45 };
  }
  function novaGotaVidro(W, H, emCima = false) {
    return { x: Math.random() * W, y: emCima ? -8 : Math.random() * H, r: 1.4 + Math.pow(Math.random(), 2) * 3.2, v: 0, rastro: 0 };
  }
  function agendarRaio() {
    tRaio = setTimeout(() => {
      if (ligado && !quieto()) raio();
      if (ligado && caixa?.dataset.clima === 'tempestade') agendarRaio();
    }, 7000 + Math.random() * 16000);
  }
  function raio() {
    const [g, W, H, s] = nitido(raioCv);
    g.clearRect(0, 0, W, H);
    // raio de verdade só às vezes; nas outras, só o clarão atrás das nuvens
    if (Math.random() < .55) {
      const galho = (x, y, ang, comp, larg, prof) => {
        g.lineWidth = larg; g.beginPath(); g.moveTo(x, y);
        let px = x, py = y;
        for (let i = 0; i < comp; i++) {
          px += Math.sin(ang) * 9 + (Math.random() - .5) * 14; py += Math.cos(ang) * 9 + Math.random() * 4;
          g.lineTo(px, py);
          if (prof < 2 && Math.random() < .07) { g.stroke(); galho(px, py, ang + (Math.random() - .5) * 1.4, comp * .45, larg * .55, prof + 1); g.lineWidth = larg; g.beginPath(); g.moveTo(px, py); }
        }
        g.stroke();
      };
      g.strokeStyle = 'rgba(235,240,255,.95)'; g.shadowColor = 'rgba(170,190,255,.9)'; g.shadowBlur = 14 * s;
      galho(W * (.2 + Math.random() * .6), 0, (Math.random() - .5) * .5, Math.round(H / 11), 2.2, 0);
    }
    UI.animar(raioCv, [{ opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: .2, offset: .3 }, { opacity: .9, offset: .4 }, { opacity: 0 }], { duration: 650 });
    UI.animar(clarao, [{ opacity: 0 }, { opacity: .55, offset: .08 }, { opacity: .1, offset: .3 }, { opacity: .4, offset: .4 }, { opacity: 0 }], { duration: 700 });
  }

  function desligarTudo() {
    clearTimeout(tChuva); clearTimeout(tRaio); clearTimeout(tMexe); clearTimeout(tBrilho); clearTimeout(tEstrelas); cancelAnimationFrame(tEstrelas); geracaoEstrelas++;
    clearTimeout(tVoo); clearTimeout(tNevoa); clearInterval(tDeriva);
    for (const a of nuvens?.children || []) a._bmp?.close(); // antes de soltar a referência (depois, nuvens já era null e as imagens ficavam na memória)
    gotas = []; vidro = []; base = null; desl = 0; px = 0; climaAntes = null; nuvens = vooCv = arcoCv = nevoaCv = null; astrosDiv = solCv = luaCv = null; luaFeita = solFeito = '';
    for (const a of imagem?.children || []) URL.revokeObjectURL(a._url);
    caixa?.remove(); caixa = null; chaveAtual = '';
    document.documentElement.classList.remove('com-ceu');
    document.documentElement.style.removeProperty('--ceu-fosco');
    if (urlFosco) { URL.revokeObjectURL(urlFosco); urlFosco = null; }
  }

  // minimizada ou escondida, a janela fica minúscula: não redesenha nesse tamanho (redesenha ao voltar)
  const tamanhoBom = () => !document.hidden && innerWidth >= 400 && innerHeight >= 300;
  addEventListener('resize', () => { if (!ligado) return; clearTimeout(tRedim); tRedim = setTimeout(() => tamanhoBom() && atualizar(), 600); });
  document.addEventListener('visibilitychange', () => { if (ligado && tamanhoBom()) atualizar(); });

  return {
    ligar(sim) {
      if (sim === ligado) { if (sim) atualizar(); return; }
      ligado = sim;
      document.documentElement.classList.toggle('com-ceu', sim);
      if (sim) atualizar(); else desligarTudo();
    },
    /** chamado a cada minuto e quando o clima muda: só redesenha se o período ou o clima mudou */
    atualizar: () => atualizar(),
    /** fundo = true: respeita "Hora do dia" desligada (o tema Céu segue sempre a hora) */
    paleta: (fundo) => paletaAgora(null, fundo),
    dia: () => numerica(PERIODOS.dia),
    sortear() { semente = Math.floor(Math.random() * 1000) + 1; atualizar(true); },
    // para testes e mockups
    _desenhar: desenhar, _periodo: periodoAgora, _paleta: paletaAgora,
    /** testes: força um período (nome ou hora "HH:MM") e um clima, com o mesmo fade de verdade */
    async _forcar(periodo, clima) {
      montar(); const tam = tamanhos(), { larg, alt } = tam;
      const pal = /^\d\d:\d\d$/.test(periodo) ? paletaAgora(new Date(`2026-01-01T${periodo}:00`)) : { P: numerica(PERIODOS[periodo]), A: astrosFixos(PERIODOS[periodo]) }, P = pal.P;
      caixa.dataset.clima = clima; chaveAtual = 'forçado';
      const mesmo = base && base.larg === larg;
      base = { periodo: P, clima, ...tam };
      const nuv = await desenharNuvens(mesmo ? desl : 0);
      await trocar(imagem, await desenhar(P, clima, larg, alt), 'ceu-img');
      if (nuv) await trocarNuvens(nuv.url, nuv.d);
      posicionarAstros(pal.A, clima);
      fazerFosco(); mexer();
      ligarChuva(CLIMAS[clima].chuva, !!CLIMAS[clima].raios); ligarEfeitos(); return 1;
    },
    _raio: () => raio(), _cintilar: () => cintilarJa?.(), _voo: (t) => voo(t), _arco: () => arcoIris(), _andar: () => andar(.06),
    _brilho: () => { clearTimeout(tBrilho); brilhoDoSol(); },
  };
})();
