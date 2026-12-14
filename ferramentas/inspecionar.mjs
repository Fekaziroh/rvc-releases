// Ferramenta de teste: roda JavaScript dentro da janela do app (compilacao de teste com SALA_DEPURAR=porta).
// Uso: node ferramentas/inspecionar.mjs 9301 "document.body.innerText"
import { readFileSync } from 'node:fs';
const [porta, bruto] = process.argv.slice(2);
const expr = bruto.startsWith('@') ? readFileSync(bruto.slice(1), 'utf8') : bruto;
const alvos = await (await fetch(`http://127.0.0.1:${porta}/json`)).json();
const pagina = alvos.find((a) => a.type === 'page' && (a.url === 'http://tauri.localhost/' || a.url.startsWith('http://tauri.localhost/index.html')));
if (!pagina) { console.error('nenhuma pagina'); process.exit(1); }
const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true } }));
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id !== 1) return;
  const r = m.result?.result;
  console.log(m.result?.exceptionDetails ? 'ERRO: ' + JSON.stringify(m.result.exceptionDetails) : typeof r?.value === 'string' ? r.value : JSON.stringify(r?.value, null, 1));
  ws.close();
};


