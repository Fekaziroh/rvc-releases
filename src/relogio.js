'use strict';
// Relógio e clima no pé da coluna da direita, antes da versão. Cada um liga e desliga em Aparência.
// A hora muda uma vez por minuto; o clima (Open-Meteo, só se a pessoa ligar e informar a cidade) a cada 30 min.

// ícones do tempo no estilo Aero (degradê e brilho), desenhados aqui mesmo
const CEU = {
  sol: '<defs><radialGradient id="cs" cx="40%" cy="35%"><stop offset="0" stop-color="#fff6c0"/><stop offset=".6" stop-color="#ffc83a"/><stop offset="1" stop-color="#f08a00"/></radialGradient></defs><g stroke="#ffb020" stroke-width="2.2" stroke-linecap="round"><path d="M16 3v3M16 26v3M3 16h3M26 16h3M6.8 6.8l2.1 2.1M23.1 23.1l2.1 2.1M6.8 25.2l2.1-2.1M23.1 8.9l2.1-2.1"/></g><circle cx="16" cy="16" r="7" fill="url(#cs)"/><ellipse cx="13.5" cy="13" rx="3" ry="1.8" fill="#fff" opacity=".7"/>',
  noite: '<defs><radialGradient id="cl" cx="40%" cy="35%"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#d7c98a"/></radialGradient></defs><path d="M20 4a11 11 0 1 0 8 15A9 9 0 0 1 20 4z" fill="url(#cl)" stroke="#bfae66" stroke-width="1"/><circle cx="8" cy="7" r="1" fill="#ffe9a0"/><circle cx="5" cy="13" r=".7" fill="#ffe9a0"/>',
  nuvem: '<defs><linearGradient id="cn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b8cde0"/></linearGradient></defs><path d="M9 25a6 6 0 0 1-.6-12 8 8 0 0 1 15.4 2.2A5 5 0 0 1 23 25z" fill="url(#cn)" stroke="#8aa6c2" stroke-width="1"/><path d="M11 15.5a5.5 5.5 0 0 1 8-2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/>',
  solNuvem: '<defs><radialGradient id="cp" cx="40%" cy="35%"><stop offset="0" stop-color="#fff6c0"/><stop offset="1" stop-color="#f5a623"/></radialGradient><linearGradient id="cq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#bcd0e2"/></linearGradient></defs><circle cx="20" cy="11" r="6" fill="url(#cp)"/><path d="M8 26a5.5 5.5 0 0 1-.5-11 7.5 7.5 0 0 1 14.4 2A4.5 4.5 0 0 1 21 26z" fill="url(#cq)" stroke="#8aa6c2" stroke-width="1"/>',
  chuva: '<defs><linearGradient id="cc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8eef5"/><stop offset="1" stop-color="#8ea4bb"/></linearGradient></defs><path d="M9 20a6 6 0 0 1-.6-12 8 8 0 0 1 15.4 2.2A5 5 0 0 1 23 20z" fill="url(#cc)" stroke="#7189a3" stroke-width="1"/><g fill="#3aa0f0"><path d="M11 23l-1.5 4a1.2 1.2 0 1 0 2.2.8z"/><path d="M17 23l-1.5 4a1.2 1.2 0 1 0 2.2.8z"/><path d="M23 23l-1.5 4a1.2 1.2 0 1 0 2.2.8z"/></g>',
  trovoada: '<defs><linearGradient id="ct" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfd8e3"/><stop offset="1" stop-color="#6d7f94"/></linearGradient><linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset="1" stop-color="#f5b800"/></linearGradient></defs><path d="M9 19a6 6 0 0 1-.6-12 8 8 0 0 1 15.4 2.2A5 5 0 0 1 23 19z" fill="url(#ct)" stroke="#5b6d82" stroke-width="1"/><path d="M17 17l-5 8h4l-2 6 6-9h-4l2-5z" fill="url(#cr)" stroke="#c98a00" stroke-width=".8" stroke-linejoin="round"/><g fill="#3aa0f0"><path d="M10 22l-1.2 3a1 1 0 1 0 1.8.6z"/><path d="M24 22l-1.2 3a1 1 0 1 0 1.8.6z"/></g>',
  neve: '<defs><linearGradient id="cv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c3d3e3"/></linearGradient></defs><path d="M9 20a6 6 0 0 1-.6-12 8 8 0 0 1 15.4 2.2A5 5 0 0 1 23 20z" fill="url(#cv)" stroke="#8aa6c2" stroke-width="1"/><g fill="#9fd0ff"><circle cx="11" cy="25" r="1.6"/><circle cx="17" cy="27" r="1.6"/><circle cx="23" cy="25" r="1.6"/></g>',
};
/** Código do tempo (WMO, do Open-Meteo) -> ícone e nome. */
function ceuDe(codigo, dia) {
  const c = Number(codigo);
  if (c === 0) return dia ? ['sol', 'Céu limpo'] : ['noite', 'Céu limpo'];
  if (c <= 2) return dia ? ['solNuvem', 'Poucas nuvens'] : ['nuvem', 'Poucas nuvens'];
  if (c === 3) return ['nuvem', 'Nublado'];
  if (c === 45 || c === 48) return ['nuvem', 'Neblina'];
  if (c >= 95) return ['trovoada', 'Trovoada'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['neve', 'Neve'];
  if (c >= 51) return ['chuva', c <= 57 ? 'Garoa' : 'Chuva'];
  return ['nuvem', 'Nublado'];
}

function climaValido(c) {
  const o = c && typeof c === 'object' ? c : {};
  // (Number(null) é 0: sem esse cuidado, quem nunca escolheu cidade ficava no ponto 0,0, com o céu umas 3 h fora da hora)
  const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const cidade = texto(o.cidade, 80);
  let lat = num(o.lat), lon = num(o.lon);
  if (lat == null || lon == null || (!cidade && lat === 0 && lon === 0)) lat = lon = null; // conserta perfis já salvos assim
  return { ligado: !!o.ligado, cidade, lat, lon };
}

let climaAgora = null, relogioHora = null, relogioClima = null;
const controlesClima = []; // desenham os interruptores (Aparência e configuração inicial)
const grau = (x) => (Number.isFinite(Number(x)) ? `${Math.round(Number(x))}°` : '–');

function renderRelogio() {
  const box = $('relogio-clima');
  const mostraHora = eu.relogio !== false;
  const mostraClima = eu.clima.ligado && eu.clima.lat != null && climaAgora;
  box.classList.toggle('oculto', !mostraHora && !mostraClima);
  const itens = [];
  if (mostraHora) itens.push(el('span', 'hora', new Date().toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' })));
  if (mostraHora && mostraClima) itens.push(el('span', 'sep'));
  if (mostraClima) {
    const [ic] = ceuDe(climaAgora.codigo, climaAgora.dia);
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 32 32'); s.setAttribute('class', 'ic-clima');
    s.innerHTML = CEU[ic]; // conteúdo fixo, daqui mesmo
    itens.push(s, el('span', 'temp', grau(climaAgora.temp)));
  }
  box.replaceChildren(...itens);
  box.classList.toggle('tem-dica', !!mostraClima);
  for (const d of controlesClima) d();
}
/** Balãozinho do clima: curto. */
function dicaClima() {
  if (!climaAgora) return null;
  const [, nome] = ceuDe(climaAgora.codigo, climaAgora.dia);
  const f = document.createDocumentFragment();
  f.append(el('b', '', `${eu.clima.cidade} · ${nome}`));
  f.append(el('div', '', `Sensação ${grau(climaAgora.sensacao)} · ${grau(climaAgora.max)} / ${grau(climaAgora.min)}`));
  return f;
}

// cada pedido tem um número: o que chegar atrasado (cidade antiga, clique duplo) não vale nem deixa uma segunda contagem
let vezClima = 0;
async function atualizarClima() {
  const minha = ++vezClima;
  clearTimeout(relogioClima);
  if (eu.clima.ligado && eu.clima.lat != null) {
    const d = await invoke('clima_agora', { lat: eu.clima.lat, lon: eu.clima.lon }).catch(() => null);
    if (minha !== vezClima) return;
    if (d && d.temp != null) climaAgora = d;
    clearTimeout(relogioClima); relogioClima = setTimeout(atualizarClima, 30 * 60000);
  } else climaAgora = null;
  renderRelogio();
  if (typeof CeuFundo !== 'undefined') CeuFundo.atualizar();
}
/** A hora muda na virada de cada minuto (uma vez por minuto, nada mais). */
function proximoMinuto() {
  clearTimeout(relogioHora);
  renderRelogio();
  // o "há 5 min" da lista de offline anda junto com o relógio (antes ficava parado até algo mudar na lista)
  if (typeof renderOffline === 'function') { renderOffline(); renderTrilhos(); }
  if (typeof renderAgora === 'function' && !st.sala) renderAgora(); // relógio grande e "há N min"
  if (typeof CeuFundo !== 'undefined') CeuFundo.atualizar(); // virou fim de tarde? (só redesenha se mudou)
  if (typeof CenarioFundo !== 'undefined') CenarioFundo.hora(); // o Pasto também acompanha a hora
  if (typeof temaDaHora === 'function') temaDaHora();
  if (typeof renderInicioTela === 'function') renderInicioTela(); // saudação, relógio e data da tela inicial // "Acompanha o céu" e "Automático"
  if (typeof lembrarEventos === 'function') { lembrarEventos(); mostrarFaixas(); }
  relogioHora = setTimeout(proximoMinuto, 60000 - (Date.now() % 60000) + 50);
}

/** Procura a cidade digitada e guarda a posição. Devolve o nome achado (ou null). */
async function procurarCidade(nome) {
  const c = await invoke('clima_cidade', { nome }).catch(() => null);
  if (!c || c.lat == null) return null;
  const achado = [c.nome, c.regiao, c.pais].filter(Boolean).join(', ');
  eu.clima = { ...eu.clima, cidade: texto(c.nome, 80), lat: Number(c.lat), lon: Number(c.lon) };
  climaAgora = null; // o tempo da cidade antiga não vale mais (se a busca falhar, não fica com o nome novo)
  salvarEmBreve();
  atualizarClima();
  return achado;
}

/** Os controles (Aparência e configuração inicial usam os mesmos, com prefixos diferentes). */
function ligarControlesClima(pre) {
  const swHora = $(pre + 'sw-relogio'), swClima = $(pre + 'sw-clima'), linha = $(pre + 'linha-cidade');
  const inp = $(pre + 'inp-cidade'), btn = $(pre + 'btn-cidade'), achou = $(pre + 'cidade-achada');
  const desenhar = () => {
    chave(swHora, eu.relogio !== false);
    chave(swClima, eu.clima.ligado);
    linha.classList.toggle('oculto', !eu.clima.ligado);
    if (document.activeElement !== inp) inp.value = eu.clima.cidade;
  };
  swHora.onclick = () => { eu.relogio = eu.relogio === false; salvarEmBreve(); desenhar(); renderRelogio(); };
  swClima.onclick = () => { eu.clima.ligado = !eu.clima.ligado; salvarEmBreve(); desenhar(); atualizarClima(); };
  const procurar = async () => {
    if (!inp.value.trim()) return;
    btn.disabled = true; achou.textContent = '…';
    const r = await procurarCidade(inp.value.trim());
    btn.disabled = false;
    achou.textContent = r ? `✓ ${r}` : 'Cidade não encontrada';
    achou.classList.toggle('erro', !r);
  };
  btn.onclick = procurar;
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); procurar(); } };
  controlesClima.push(desenhar);
  desenhar();
}

function ligarRelogio() {
  $('relogio-clima')._dica = dicaClima;
  ligarControlesClima('cfg-');
  ligarControlesClima('bv-');
  proximoMinuto();
  atualizarClima();
}
