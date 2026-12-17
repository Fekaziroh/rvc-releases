// Desfaz acentos corrompidos ("Ã§" -> "ç") causados por ler UTF-8 como Windows-1252.
// Só troca trechos que viram UTF-8 válido de novo; texto correto fica como está. Também tira o BOM.
// Uso: node ferramentas/consertar-acentos.mjs arquivo1 arquivo2 ...
import { readFileSync, writeFileSync } from 'node:fs';

const cp1252 = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };
const byte = (ch) => { const c = ch.codePointAt(0); return c < 0x100 ? c : cp1252[c]; };
const especiais = Object.keys(cp1252).map((k) => String.fromCodePoint(+k)).join('');
const re = new RegExp(`[\\u00c2-\\u00f4][\\u0080-\\u00bf${especiais}]+`, 'gu');
const dec = new TextDecoder('utf-8', { fatal: true });

for (const arq of process.argv.slice(2)) {
  let t = readFileSync(arq, 'utf8');
  const bom = t.charCodeAt(0) === 0xfeff;
  if (bom) t = t.slice(1);
  let trocas = 0;
  let antes;
  do {
    antes = t;
    t = t.replace(re, (m) => {
      const bytes = [...m].map(byte);
      if (bytes.some((b) => b === undefined)) return m;
      try { const r = dec.decode(Uint8Array.from(bytes)); trocas++; return r; } catch { return m; }
    });
  } while (t !== antes); // repete caso tenha sido corrompido duas vezes
  writeFileSync(arq, t, 'utf8');
  console.log(`${arq}: ${trocas} trechos corrigidos${bom ? ', BOM removido' : ''}`);
}
