'use strict';
// Desenhar na live: lápis no canto da tela (ao lado do controle). Quem desenha manda os traços pelo canal de dados
// para todos da sala; cada um desenha por cima da mesma live, na cor do perfil de quem riscou. O traço some sozinho.

const RISCO_FICA = 3000, RISCO_SOME = 900, RISCO_MAX = 60, RISCO_PONTOS = 2000;
// o que cada um escolhe no botão direito do lápis: quanto tempo o traço fica (1 a 6 s; mais que isso viraria pichação
// na live dos outros), o tom da própria cor (mais claro ou mais escuro, a cor continua a do perfil) e a opacidade
const FICA_MIN = 1, FICA_MAX = 6;
const lapisValido = (l) => ({
  fica: Math.min(FICA_MAX, Math.max(FICA_MIN, Math.round(Number(l?.fica) || RISCO_FICA / 1000))),
  tom: Math.min(2, Math.max(-2, Math.round(Number(l?.tom) || 0))),
  op: Math.min(100, Math.max(40, Math.round((Number(l?.op) || 100) / 10) * 10)),
});
const riscos = new Map(); // `${autor}:${id}` -> { alvo, cor, pts: [x, y, ...], fim }
const desenho = { box: null, atual: null, novos: [], envio: 0, laco: 0, n: 0 };

/** Tela da live de alguém (ou a sua prévia, quando o alvo é você). */
function telaDaLive(alvo) {
  for (const [k, e] of st.midia) if (/^[nt]:/.test(k) && (alvo === eu.id ? !e._par : e._par?.id === alvo)) return e;
  return null;
}
// sem cor no perfil (cinza): o amarelo de destaque, que aparece em qualquer imagem
const corBase = () => (eu.corModo === 'nenhuma' || !eu.cor ? '#ffc857' : eu.cor);
/** A cor do traço: a do perfil, puxada para o branco ou para o preto conforme o tom escolhido. */
function corRisco() {
  const c = corBase(), tom = lapisValido(eu.lapis).tom;
  if (!tom) return c;
  const alvo = tom > 0 ? 255 : 0, k = Math.abs(tom) * .28;
  return '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + alvo * k).toString(16).padStart(2, '0')).join('');
}
const alvoDa = (box) => (box._par ? box._par.id : eu.id);

function botaoDesenhar(box) {
  const b = botaoTela('lapis', 'Desenhar', () => (desenho.box === box ? pararDeDesenhar() : comecarADesenhar(box)));
  b.classList.add('btn-desenhar');
  b.removeAttribute('title'); b.dataset.dica = 'Desenhar|Botão direito: opções';
  b.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); menuLapis({ x: e.clientX, y: e.clientY }); };
  return b;
}
/** Botão direito no lápis: três réguas (tempo, tom, opacidade), com a amostra do traço. */
function menuLapis(pos) {
  const l = lapisValido(eu.lapis);
  const amostra = el('span', 'lapis-amostra');
  const pintar = () => { amostra.style.background = corRisco(); amostra.style.opacity = lapisValido(eu.lapis).op / 100; };
  const regua = (rotulo, min, max, valor, texto, mudar) => {
    const box = el('div', 'volume lapis-regua');
    const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = 1; r.value = valor;
    const val = el('span', 'valor', texto(valor));
    const linha = el('div', 'linha-vol'); linha.append(el('span', '', rotulo), val);
    r.oninput = () => { val.textContent = texto(+r.value); mudar(+r.value); eu.lapis = lapisValido(eu.lapis); pintar(); salvarEmBreve(); };
    box.append(linha, r);
    return box;
  };
  const TONS = ['Mais escuro', 'Escuro', 'Normal', 'Claro', 'Mais claro'];
  const cab = el('div', 'lapis-cab'); cab.append(amostra, el('span', '', 'Lápis'));
  pintar();
  UI.abrirMenu(pos, [
    { elemento: cab },
    { elemento: regua('Some depois de', FICA_MIN, FICA_MAX, l.fica, (v) => `${v} s`, (v) => { eu.lapis = { ...lapisValido(eu.lapis), fica: v }; }) },
    { elemento: regua('Tom', -2, 2, l.tom, (v) => TONS[v + 2], (v) => { eu.lapis = { ...lapisValido(eu.lapis), tom: v }; }) },
    { elemento: regua('Opacidade', 4, 10, l.op / 10, (v) => `${v * 10}%`, (v) => { eu.lapis = { ...lapisValido(eu.lapis), op: v * 10 }; }) },
  ]);
}

function telaRisco(box) {
  let c = box.querySelector(':scope > canvas.risco');
  if (!c) {
    c = el('canvas', 'risco');
    c.onpointerdown = (e) => {
      if (desenho.box !== box || e.button !== 0) return;
      e.preventDefault(); c.setPointerCapture(e.pointerId);
      desenho.atual = { id: ++desenho.n, alvo: alvoDa(box) };
      const l = lapisValido(eu.lapis);
      riscos.set(eu.id + ':' + desenho.atual.id, { alvo: desenho.atual.alvo, cor: corRisco(), fica: l.fica * 1000, op: l.op / 100, pts: [], fim: 0 });
      ponto(e);
    };
    c.onpointermove = (e) => { if (desenho.atual) ponto(e); };
    c.onpointerup = c.onpointercancel = c.onlostpointercapture = () => {
      if (!desenho.atual) return;
      const r = riscos.get(eu.id + ':' + desenho.atual.id);
      if (r) r.fim = performance.now();
      enviarRisco(true);
      desenho.atual = null;
    };
    box.append(c);
  }
  return c;
}

function ponto(e) {
  const p = pontoNaImagem(desenho.box, e);
  const r = riscos.get(eu.id + ':' + desenho.atual.id);
  if (p) { p.x = Math.max(0, Math.min(1, p.x)); p.y = Math.max(0, Math.min(1, p.y)); }
  if (!p || !r || r.pts.length >= RISCO_PONTOS * 2) return;
  const x = Math.round(p.x * 1e4) / 1e4, y = Math.round(p.y * 1e4) / 1e4;
  r.pts.push(x, y); desenho.novos.push(x, y);
  if (!desenho.envio) desenho.envio = setTimeout(() => enviarRisco(false), 40);
  animarRiscos();
}

function enviarRisco(fim) {
  clearTimeout(desenho.envio); desenho.envio = 0;
  const a = desenho.atual;
  if (!a || (!desenho.novos.length && !fim)) return;
  const l = lapisValido(eu.lapis);
  // t e o: versões antigas ignoram (o traço fica 3 s e sem transparência para quem não atualizou)
  const msg = JSON.stringify({ risco: { a: a.alvo, i: a.id, c: corRisco(), t: l.fica * 1000, o: l.op / 100, p: desenho.novos.splice(0), f: fim ? 1 : 0 } });
  for (const par of st.pares.values()) if (par.dc?.readyState === 'open') par.dc.send(msg);
}

/** Traço vindo de outra pessoa da sala (rede.js). Tudo validado: vem de fora. */
function receberRisco(par, d) {
  if (!d || typeof d.a !== 'string' || d.a.length > 64 || !Number.isInteger(d.i) || !Array.isArray(d.p) || d.p.length > 800 || d.p.length % 2) return;
  if (!d.p.every((v) => typeof v === 'number' && v >= -0.05 && v <= 1.05)) return;
  const box = telaDaLive(d.a);
  if (!box) return; // não está vendo essa live
  telaRisco(box);
  const k = par.id + ':' + d.i;
  let r = riscos.get(k);
  if (!r) {
    if (riscos.size >= RISCO_MAX) {
      // cheio: sai o mais antigo, mas nunca o traço que você está fazendo agora
      const meu = desenho.atual && eu.id + ':' + desenho.atual.id;
      for (const k2 of riscos.keys()) if (k2 !== meu) { riscos.delete(k2); break; }
    }
    const t = Number(d.t), o = Number(d.o);
    r = { alvo: d.a, cor: /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : '#ffc857', fica: Number.isFinite(t) ? Math.min(FICA_MAX, Math.max(FICA_MIN, t / 1000)) * 1000 : RISCO_FICA,
      op: Number.isFinite(o) ? Math.min(1, Math.max(.4, o)) : 1, pts: [], fim: 0 };
    riscos.set(k, r);
  }
  if (r.pts.length < RISCO_PONTOS * 2) r.pts.push(...d.p);
  r.ult = performance.now();
  if (d.f) r.fim = r.ult;
  animarRiscos();
}

/** Redesenha só enquanto há traço na tela (parado, não gasta nada). */
function animarRiscos() {
  if (desenho.laco) return;
  desenho.laco = requestAnimationFrame(() => { desenho.laco = 0; pintarRiscos(); });
}

function pintarRiscos() {
  const agora = performance.now(), porTela = new Map();
  for (const [k, r] of riscos) {
    // quem desenhava saiu no meio do traço (o fim nunca chegou): o traço termina sozinho
    if (!r.fim && r.ult && agora - r.ult > 4000) r.fim = r.ult;
    if (r.fim && agora - r.fim > (r.fica || RISCO_FICA) + RISCO_SOME) { riscos.delete(k); continue; }
    const box = telaDaLive(r.alvo);
    if (!box) { riscos.delete(k); continue; }
    if (!porTela.has(box)) porTela.set(box, []);
    porTela.get(box).push(r);
  }
  for (const c of document.querySelectorAll('.tela > canvas.risco')) {
    const box = c.parentElement, lista = porTela.get(box) || [];
    const dpr = devicePixelRatio || 1, w = Math.round(box.clientWidth * dpr), h = Math.round(box.clientHeight * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    if (!lista.length) continue;
    // mesma conta do pontoNaImagem, ao contrário: 0..1 da imagem -> pixels do canvas
    const m = box._visor?.canvas || box._video, iw = m?.width || m?.videoWidth, ih = m?.height || m?.videoHeight;
    if (!iw || !ih) continue;
    const mr = m.getBoundingClientRect(), br = box.getBoundingClientRect();
    const kk = Math.min(mr.width / iw, mr.height / ih);
    const x0 = (mr.left - br.left + (mr.width - iw * kk) / 2) * dpr, y0 = (mr.top - br.top + (mr.height - ih * kk) / 2) * dpr;
    const sx = iw * kk * dpr, sy = ih * kk * dpr;
    g.save();
    g.beginPath(); g.rect(x0, y0, sx, sy); g.clip(); // só dentro da imagem (nada por cima das faixas e dos controles)
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 4 * dpr;
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 3 * dpr;
    for (const r of lista) {
      g.globalAlpha = (r.op ?? 1) * (r.fim ? Math.max(0, Math.min(1, 1 - (agora - r.fim - (r.fica || RISCO_FICA)) / RISCO_SOME)) : 1);
      g.strokeStyle = r.cor;
      g.beginPath();
      for (let i = 0; i < r.pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](x0 + r.pts[i] * sx, y0 + r.pts[i + 1] * sy);
      if (r.pts.length === 2) g.lineTo(x0 + r.pts[0] * sx + 0.1, y0 + r.pts[1] * sy);
      g.stroke();
    }
    g.restore();
  }
  // só anima enquanto algum traço está sumindo; nos 3 s em que ele fica parado na tela, espera sem desenhar
  const fins = [...riscos.values()].filter((r) => r.fim).map((r) => r.fim + (r.fica || RISCO_FICA));
  clearTimeout(desenho.confere);
  if (fins.some((t) => t <= agora)) animarRiscos();
  else if (fins.length) desenho.confere = setTimeout(animarRiscos, Math.min(...fins) - agora + 5);
  else if ([...riscos.values()].some((r) => r.ult)) { clearTimeout(desenho.confere); desenho.confere = setTimeout(animarRiscos, 1000); }
}

function comecarADesenhar(box) {
  if (desenho.box) pararDeDesenhar();
  if (typeof jogo !== 'undefined' && jogo.box === box) pararDeJogar();
  desenho.box = box;
  telaRisco(box);
  box.classList.add('desenhando');
  for (const b of box.querySelectorAll('.btn-desenhar')) { b.classList.add('ligado'); b.dataset.dica = 'Parar de desenhar|Botão direito: opções'; }
}

function pararDeDesenhar() {
  const box = desenho.box;
  if (!box) return;
  if (desenho.atual) { const r = riscos.get(eu.id + ':' + desenho.atual.id); if (r) r.fim = performance.now(); enviarRisco(true); desenho.atual = null; }
  desenho.box = null;
  box.classList.remove('desenhando');
  for (const b of box.querySelectorAll('.btn-desenhar')) { b.classList.remove('ligado'); b.dataset.dica = 'Desenhar|Botão direito: opções'; }
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && desenho.box) pararDeDesenhar(); });
