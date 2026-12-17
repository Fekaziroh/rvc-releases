// Ferramenta de teste: tira foto SO da janela do app (compilacao de teste com SALA_DEPURAR=porta).
// Uso: node ferramentas/foto.mjs 9301 saida.png
import { writeFileSync } from 'node:fs';
const [porta, arquivo] = process.argv.slice(2);
const alvos = await (await fetch(`http://127.0.0.1:${porta}/json`)).json();
const pagina = alvos.find((a) => a.type === 'page' && (a.url === 'http://tauri.localhost/' || a.url.startsWith('http://tauri.localhost/index.html')));
const ws = new WebSocket(pagina.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png' } }));
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id !== 1) return;
  writeFileSync(arquivo, Buffer.from(m.result.data, 'base64'));
  console.log('ok');
  ws.close();
};
