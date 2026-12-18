'use strict';
// Desenhar na live: lápis no canto da tela (ao lado do controle). Quem desenha manda os traços pelo canal de dados
// para todos da sala; cada um desenha por cima da mesma live, na cor do perfil de quem riscou. O traço some sozinho.

const RISCO_FICA = 3000, RISCO_SOME = 900, RISCO_MAX = 60, RISCO_PONTOS = 2000;
const riscos = new Map(); // `${autor}:${id}` -> { alvo, cor, pts: [x, y, ...], fim }
const desenho = { box: null, atual: null, novos: [], envio: 0, laco: 0, n: 0 };

/** Tela da live de alguém (ou a sua prévia, quando o alvo é você). */
function telaDaLive(alvo) {
  for (const [k, e] of st.midia) if (/^[nt]:/.test(k) && (alvo === eu.id ? !e._par : e._par?.id === alvo)) return e;
  return null;
}
// sem cor no perfil (cinza): o amarelo de destaque, que aparece em qualquer imagem
const corRisco = () => (eu.corModo === 'nenhuma' || !eu.cor ? '#ffc857' : eu.cor);
const alvoDa = (box) => (box._par ? box._par.id : eu.id);

function botaoDesenhar(box) {
  const b = botaoTela('lapis', 'Desenhar', () => (desenho.box === box ? pararDeDesenhar() : comecarADesenhar(box)));
  b.classList.add('btn-desenhar');
  return b;
}

function telaRisco(box) {
  let c = box.querySelector(':scope > canvas.risco');
  if (!c) {
    c = el('canvas', 'risco');
    c.onpointerdown = (e) => {
      if (desenho.box !== box || e.button !== 0) return;
      e.preventDefault(); c.setPointerCapture(e.pointerId);
      desenho.atual = { id: ++desenho.n, alvo: alvoDa(box) };
      riscos.set(eu.id + ':' + desenho.atual.id, { alvo: desenho.atual.alvo, cor: corRisco(), pts: [], fim: 0 });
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
  const msg = JSON.stringify({ risco: { a: a.alvo, i: a.id, c: corRisco(), p: desenho.novos.splice(0), f: fim ? 1 : 0 } });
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
    r = { alvo: d.a, cor: /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : '#ffc857', pts: [], fim: 0 };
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
    if (r.fim && agora - r.fim > RISCO_FICA + RISCO_SOME) { riscos.delete(k); continue; }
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
      g.globalAlpha = r.fim ? Math.max(0, Math.min(1, 1 - (agora - r.fim - RISCO_FICA) / RISCO_SOME)) : 1;
      g.strokeStyle = r.cor;
      g.beginPath();
      for (let i = 0; i < r.pts.length; i += 2) g[i ? 'lineTo' : 'moveTo'](x0 + r.pts[i] * sx, y0 + r.pts[i + 1] * sy);
      if (r.pts.length === 2) g.lineTo(x0 + r.pts[0] * sx + 0.1, y0 + r.pts[1] * sy);
      g.stroke();
    }
    g.restore();
  }
  // só anima enquanto algum traço está sumindo; nos 3 s em que ele fica parado na tela, espera sem desenhar
  const fins = [...riscos.values()].filter((r) => r.fim).map((r) => r.fim + RISCO_FICA);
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
  for (const b of box.querySelectorAll('.btn-desenhar')) { b.classList.add('ligado'); b.title = 'Parar de desenhar'; }
}

function pararDeDesenhar() {
  const box = desenho.box;
  if (!box) return;
  if (desenho.atual) { const r = riscos.get(eu.id + ':' + desenho.atual.id); if (r) r.fim = performance.now(); enviarRisco(true); desenho.atual = null; }
  desenho.box = null;
  box.classList.remove('desenhando');
  for (const b of box.querySelectorAll('.btn-desenhar')) { b.classList.remove('ligado'); b.title = 'Desenhar'; }
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && desenho.box) pararDeDesenhar(); });
