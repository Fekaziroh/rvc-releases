// Ferramenta de teste: lista sombras cortadas em quadrado (um pai com overflow corta a sombra).
// Uso: node ferramentas/inspecionar.mjs 9302 "$(cat ferramentas/cortes.js)"
(() => {
  // sombras de fora (box-shadow sem inset) cortadas por um ancestral com overflow != visible
  const out = [];
  const partes = (s) => s === 'none' ? [] : s.split(/,(?![^(]*\))/).map((x) => x.trim()).filter((x) => !x.includes('inset'));
  for (const e of document.querySelectorAll('body *')) {
    if (!e.offsetWidth) continue;
    const cs = getComputedStyle(e);
    let ext = 0;
    for (const p of partes(cs.boxShadow)) {
      const n = (p.replace(/rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]+/gi, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
      const [x = 0, y = 0, b = 0, sp = 0] = n;
      if (b <= 0 && sp <= 0) continue;
      ext = Math.max(ext, Math.abs(x) + Math.abs(y) + b + sp);
    }
    if (ext < 3) continue;
    const r = e.getBoundingClientRect();
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      const ca = getComputedStyle(a);
      if (ca.overflow === 'visible' && ca.overflowX === 'visible' && ca.overflowY === 'visible' && ca.clipPath === 'none' && ca.contain.indexOf('paint') < 0) continue;
      const q = a.getBoundingClientRect();
      const folga = Math.min(r.left - q.left, q.right - r.right, r.top - q.top, q.bottom - r.bottom) + (ca.overflow === 'clip' ? parseFloat(ca.overflowClipMargin) || 0 : 0); if (folga < -2) break;
      if (folga < ext * 0.6) out.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} (#${e.id}) sombra ${Math.round(ext)}px, folga ${Math.round(folga)}px em ${a.tagName.toLowerCase()}.${[...a.classList].join('.')} (#${a.id}) ov=${ca.overflow}`);
      break;
    }
  }
  return JSON.stringify([...new Set(out)], null, 1);
})()
