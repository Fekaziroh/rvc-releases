'use strict';
// Editor de imagem: antes de mandar uma imagem e ao criar figurinha.
// Girar, espelhar, aproximar e arrastar (o que fica no quadro é o que vai) e "Tirar fundo":
// apaga o fundo liso que encosta nas bordas (parecido com a cor dos cantos), com a borda suave.
// Devolve um canvas com o resultado, ou null se cancelou.

/** Tirar fundo: de todas as bordas para dentro, some o que parece com o fundo (cor dos cantos). */
function tirarFundo(cv) {
  const W = cv.width, H = cv.height, g = cv.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, W, H), px = img.data;
  const cor = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  const cantos = [0, W - 1, (H - 1) * W, H * W - 1].map(cor);
  const ref = cantos.reduce((a, c) => a.map((v, k) => v + c[k] / 4), [0, 0, 0]);
  const dist = (i) => { const o = i * 4; return Math.hypot(px[o] - ref[0], px[o + 1] - ref[1], px[o + 2] - ref[2]); };
  const TOL = 48, visto = new Uint8Array(W * H), fila = new Int32Array(W * H);
  let ini = 0, fim = 0;
  const por = (i) => { if (!visto[i] && px[i * 4 + 3] > 10 && dist(i) < TOL) { visto[i] = 1; fila[fim++] = i; } };
  for (let x = 0; x < W; x++) { por(x); por((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { por(y * W); por(y * W + W - 1); }
  while (ini < fim) {
    const i = fila[ini++], x = i % W, y = (i / W) | 0;
    if (x > 0) por(i - 1); if (x < W - 1) por(i + 1); if (y > 0) por(i - W); if (y < H - 1) por(i + W);
  }
  for (let i = 0; i < W * H; i++) {
    if (visto[i]) { px[i * 4 + 3] = 0; continue; }
    // borda suave: quem encosta no fundo apagado fica meio transparente, conforme se parece com ele
    const x = i % W, y = (i / W) | 0;
    const vizinho = (x > 0 && visto[i - 1]) || (x < W - 1 && visto[i + 1]) || (y > 0 && visto[i - W]) || (y < H - 1 && visto[i + W]);
    if (vizinho) px[i * 4 + 3] = Math.min(px[i * 4 + 3], Math.round(255 * Math.min(1, dist(i) / (TOL * 2))));
  }
  g.putImageData(img, 0, 0);
}

/** op: { quadrado (figurinha), titulo, botao, saida (lado maior do resultado), tirarFundo (já ligado) } */
function editarImagem(fonte, op = {}) {
  return new Promise((pronto) => {
    const MAX = 1600;
    // a imagem de trabalho (girar e espelhar mexem nela; o fundo tirado também)
    const base = el('canvas');
    const k0 = Math.min(1, MAX / Math.max(fonte.width, fonte.height));
    base.width = Math.round(fonte.width * k0); base.height = Math.round(fonte.height * k0);
    base.getContext('2d').drawImage(fonte, 0, 0, base.width, base.height);
    let trab = base, semFundo = false, zoom = 1, cx = 0, cy = 0;
    const refazer = () => {
      trab = el('canvas'); trab.width = base.width; trab.height = base.height;
      trab.getContext('2d').drawImage(base, 0, 0);
      if (semFundo) tirarFundo(trab);
    };
    const centrar = () => { cx = trab.width / 2; cy = trab.height / 2; }; // só quando o tamanho muda (o recorte escolhido fica)

    const d = el('dialog', 'dlg-pequeno dlg-editor');
    const f = el('form', 'dlg'); f.method = 'dialog';
    const cv = el('canvas', 'editor-cv');
    const dpr = Math.min(2, devicePixelRatio || 1);
    let VW = 360, VH = 360;
    const medir = () => {
      if (op.quadrado) { VW = VH = 320; }
      else { const a = trab.width / trab.height; VW = a >= 1 ? 380 : Math.round(300 * a); VH = a >= 1 ? Math.round(380 / a) : 300; }
      cv.width = VW * dpr; cv.height = VH * dpr; cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
    };
    const zoomR = el('input'); zoomR.type = 'range'; zoomR.min = '1'; zoomR.max = '4'; zoomR.step = '0.01'; zoomR.value = '1'; zoomR.setAttribute('aria-label', 'Zoom');
    const linhaZoom = el('div', 'recorte-zoom'); linhaZoom.append(el('span', '', '−'), zoomR, el('span', '', '+'));
    const ferramentas = el('div', 'editor-ferr');
    const bt = (txt, acao) => { const b = el('button', 'btn pequeno', txt); b.type = 'button'; b.onclick = acao; ferramentas.append(b); return b; };
    const girar = (sentido) => {
      const n = el('canvas'); n.width = base.height; n.height = base.width;
      const g = n.getContext('2d'); g.translate(n.width / 2, n.height / 2); g.rotate(sentido * Math.PI / 2); g.drawImage(base, -base.width / 2, -base.height / 2);
      base.width = n.width; base.height = n.height; base.getContext('2d').drawImage(n, 0, 0);
      refazer(); centrar(); medir(); desenhar();
    };
    bt('Girar', () => girar(1));
    bt('Espelhar', () => {
      const n = el('canvas'); n.width = base.width; n.height = base.height;
      const g = n.getContext('2d'); g.translate(n.width, 0); g.scale(-1, 1); g.drawImage(base, 0, 0);
      base.getContext('2d').clearRect(0, 0, base.width, base.height); base.getContext('2d').drawImage(n, 0, 0);
      refazer(); cx = trab.width - cx; desenhar();
    });
    const fundoB = bt('Tirar fundo', () => { semFundo = !semFundo; fundoB.classList.toggle('primario', semFundo); refazer(); desenhar(); });
    const acoes = el('div', 'acoes');
    const cancelar = el('button', 'btn', 'Cancelar'); cancelar.value = 'cancelar';
    const ok = el('button', 'btn primario', op.botao || 'Pronto'); ok.value = 'ok';
    acoes.append(cancelar, ok);
    f.append(el('h2', '', op.titulo || 'Editar imagem'), cv, linhaZoom, ferramentas, acoes);
    d.append(f); document.body.append(d);

    const g = cv.getContext('2d');
    // o recorte: no modo figurinha um quadrado; senão, a imagem inteira no zoom 1
    const regiao = () => {
      const W = trab.width, H = trab.height;
      let w = op.quadrado ? Math.min(W, H) : W, h = op.quadrado ? Math.min(W, H) : H;
      w /= zoom; h /= zoom;
      cx = Math.min(W - w / 2, Math.max(w / 2, cx)); cy = Math.min(H - h / 2, Math.max(h / 2, cy));
      return { x: cx - w / 2, y: cy - h / 2, w, h };
    };
    const xadrez = (() => { const c = el('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#e6ebf0'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#fff'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8); return c; })();
    function desenhar() {
      const r = regiao();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = g.createPattern(xadrez, 'repeat'); g.fillRect(0, 0, VW, VH); // o xadrez mostra o que ficou transparente
      g.imageSmoothingQuality = 'high';
      g.drawImage(trab, r.x, r.y, r.w, r.h, 0, 0, VW, VH);
    }
    let arrasto = null;
    cv.onpointerdown = (e) => { arrasto = { x: e.clientX, y: e.clientY, cx, cy }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!arrasto) return; const r = regiao(), k = r.w / VW; cx = arrasto.cx - (e.clientX - arrasto.x) * k; cy = arrasto.cy - (e.clientY - arrasto.y) * k; desenhar(); };
    cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = () => { arrasto = null; }; // Alt+Tab no meio do arraste não deixa a imagem grudada no mouse
    cv.onwheel = (e) => { e.preventDefault(); zoom = Math.min(4, Math.max(1, zoom * Math.pow(1.0015, -e.deltaY))); zoomR.value = String(zoom); desenhar(); };
    zoomR.oninput = () => { zoom = +zoomR.value; desenhar(); };
    d.onclose = () => {
      let saida = null;
      if (d.returnValue === 'ok') {
        const r = regiao(), lado = op.saida || 1920, k = Math.min(1, lado / Math.max(r.w, r.h));
        saida = el('canvas'); saida.width = Math.max(1, Math.round(r.w * k)); saida.height = Math.max(1, Math.round(r.h * k));
        const sg = saida.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(trab, r.x, r.y, r.w, r.h, 0, 0, saida.width, saida.height);
        saida._semFundo = semFundo;
      }
      pronto(saida);
      d.remove();
    };
    if (op.tirarFundo) { semFundo = true; fundoB.classList.add('primario'); }
    refazer(); centrar(); medir(); desenhar();
    d.showModal();
  });
}
