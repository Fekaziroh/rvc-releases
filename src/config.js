'use strict';
// Configuração inicial, Configurações e aba Aplicativo (atualizações, versões, reparar e remover).

// ------------------------------------------------------------ configuração inicial (primeira vez)
const bv = { passo: 1, relogio: null, falou: false, silencioDesde: null };

function abrirBoasVindas() {
  $('bv-nome').value = eu.nome || '';
  $('bv-tag').value = minhaTag() || normalizarTag(eu.nome);
  bv.tagMexida = !!minhaTag();
  $('bv-bio').value = eu.bio || '';
  $('bv-avisos').checked = eu.avisarMsgs !== false;
  $('bv-sons').checked = !!eu.sons;
  bv.passo = 1;
  $('boas-vindas').classList.remove('oculto');
  desenharBoasVindas();
  setTimeout(() => $('bv-nome').focus(), 80);
}

function desenharBoasVindas() {
  for (const s of document.querySelectorAll('.bv-passo')) s.classList.toggle('atual', +s.dataset.n === bv.passo);
  [...$('bv-passos').children].forEach((i, n) => { i.className = n + 1 < bv.passo ? 'feito' : n + 1 === bv.passo ? 'atual' : ''; });
  $('bv-voltar').style.visibility = bv.passo > 1 ? 'visible' : 'hidden';
  $('bv-pular').style.display = bv.passo >= 2 && bv.passo <= 4 ? '' : 'none';
  $('bv-continuar').textContent = bv.passo === 6 ? 'Entrar no RVC!' : 'Continuar';
  $('bv-continuar').disabled = bv.passo === 1 && !$('bv-nome').value.trim();
  $('bv-tag').disabled = !!minhaTag();
  $('bv-tag-erro').textContent = bv.passo === 1 && !minhaTag() && $('bv-tag').value ? problemaTag($('bv-tag').value) : '';
  $('bv-bonequinho').src = `img/rvc-${iconeAtual()}-128.png`;
  preencherAvatar($('bv-av'), { id: eu.id, eu: true, nome: $('bv-nome').value.trim() || eu.nome || '?', cor: eu.cor });
  if (bv.passo === 2) { renderBvCores(); renderEscolhasFoto('bv-'); }
  if (bv.passo === 3) {
    renderBvTemas();
  }
  if (bv.passo === 6) renderBvPronto();
}

async function irPara(n) {
  if (bv.passo === 1) { // guarda o nome ao sair do primeiro passo
    const nome = $('bv-nome').value.trim().slice(0, 32);
    if (!nome) return;
    if (n > 1 && !minhaTag()) {
      const erro = await definirTag($('bv-tag').value || normalizarTag(nome));
      if (erro) { $('bv-tag-erro').textContent = erro; $('bv-tag').focus(); return; }
    }
    if (nome !== eu.nome) { eu.nome = nome; salvarEmBreve(); anunciar(); }
  }
  if (bv.passo === 4) sairTesteMic();
  bv.passo = Math.max(1, Math.min(6, n));
  if (bv.passo === 4) entrarTesteMic();
  desenharBoasVindas();
}

// ------------------------------------------------------------ cor do perfil: Auto (tirada da foto), Sem cor ou uma das cores
const COR_NEUTRA = '#9aa6b3';
/** A cor mais marcante da foto (média das partes mais coloridas), um pouco mais viva. */
function corDaFoto(foto) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 24;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 24, 24);
      const d = g.getImageData(0, 0, 24, 24).data;
      let r = 0, gg = 0, b = 0, peso = 0;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        const sat = mx ? (mx - mn) / mx : 0, luz = mx / 255;
        const p = sat * sat * (luz > 0.15 && luz < 0.97 ? 1 : 0.05) + 0.001; // pixel colorido pesa mais que cinza
        r += d[i] * p; gg += d[i + 1] * p; b += d[i + 2] * p; peso += p;
      }
      // puxa para um tom vivo e claro, como as cores prontas
      let [h, s, l] = hsl(r / peso, gg / peso, b / peso);
      s = Math.max(s, 0.55); l = Math.min(0.72, Math.max(0.58, l));
      ok(hexDe(h, s, l));
    };
    img.onerror = () => ok(null);
    img.src = foto;
  });
}
function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hexDe(h, s, l) {
  const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}
/** Recalcula a cor quando ela vem da foto (sem foto, volta para a primeira cor). */
async function atualizarCorAuto() {
  if (eu.corModo !== 'auto') return;
  const c = eu.foto ? await corDaFoto(eu.foto) : null;
  eu.cor = c || CORES[0];
}
async function escolherCor(modo, c) {
  eu.corModo = modo;
  if (modo === 'fixa') { eu.cor = corValida(c || eu.corFixa || CORES[0]); eu.corFixa = eu.cor; }
  else if (modo === 'nenhuma') eu.cor = COR_NEUTRA;
  else await atualizarCorAuto();
  salvarEmBreve(); anunciar(); render();
  renderCores(); renderPrevia();
  if (!$('boas-vindas').classList.contains('oculto')) desenharBoasVindas();
}
/** Cor do perfil: três jeitos (Auto, Cor, Transparente). Em "Cor" abre a paleta: as prontas e qualquer outra.
 *  Perfil e configuração inicial usam a mesma. */
// ------------------------------------------------------------ seletor de cor: quadrado (saturação e brilho), barra de tom,
// código hex com conta-gotas, e as cores recentes embaixo
function hsvParaHex(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(5) + f(3) + f(1);
}
function hexParaHsv(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const h = d === 0 ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return [(h + 360) % 360, mx ? d / mx : 0, mx];
}
function guardarRecente(hex) {
  eu.coresRecentes = [hex, ...(eu.coresRecentes || []).filter((x) => x.toLowerCase() !== hex.toLowerCase())].slice(0, 8);
}
function seletorCor() {
  let [h, s, v] = hexParaHsv(corValida(eu.cor));
  const box = el('div', 'seletor-cor');
  const sv = el('div', 'sc-quadrado'), pSv = el('span', 'sc-ponto');
  const tom = el('div', 'sc-tom'), pTom = el('span', 'sc-ponto');
  sv.append(pSv); tom.append(pTom);
  const linhaHex = el('div', 'sc-hex');
  const inp = el('input'); inp.maxLength = 7; inp.spellcheck = false; inp.setAttribute('aria-label', 'Código da cor');
  const conta = el('button', 'gota sem-borda sc-conta'); conta.type = 'button'; conta.title = 'Pegar uma cor da tela'; conta.setAttribute('aria-label', conta.title);
  conta.append(icone('contaGotas'));
  conta.classList.toggle('oculto', !('EyeDropper' in window));
  linhaHex.append(el('span', 'sc-cerq', '#'), inp, conta);
  const recentes = el('div', 'sc-recentes');
  box.append(sv, tom, linhaHex, recentes);
  const hex = () => hsvParaHex(h, s, v);
  const desenhar = () => {
    sv.style.setProperty('--tom', `hsl(${h} 100% 50%)`);
    pSv.style.left = s * 100 + '%'; pSv.style.top = (1 - v) * 100 + '%'; pSv.style.background = hex();
    pTom.style.left = (h / 360) * 100 + '%'; pTom.style.background = `hsl(${h} 100% 50%)`;
    if (document.activeElement !== inp) inp.value = hex().slice(1);
  };
  // enquanto arrasta, só a prévia muda; ao soltar, guarda e avisa os amigos
  const previa = () => { eu.cor = hex(); eu.corFixa = eu.cor; desenhar(); renderPrevia(); };
  const confirmar = () => { guardarRecente(hex()); escolherCor('fixa', hex()); };
  const arrastar = (alvo, mover) => {
    let pegou = false;
    alvo.onpointerdown = (e) => { pegou = true; alvo.setPointerCapture(e.pointerId); mover(e); previa(); };
    alvo.onpointermove = (e) => { if (alvo.hasPointerCapture(e.pointerId)) { mover(e); previa(); } };
    // solta (ou perde o mouse no meio, com Alt+Tab): guarda a cor uma vez só (antes, perdida no meio ficava só na prévia)
    alvo.onpointerup = alvo.onpointercancel = alvo.onlostpointercapture = (e) => { if (!pegou) return; pegou = false; if (alvo.hasPointerCapture(e.pointerId)) alvo.releasePointerCapture(e.pointerId); confirmar(); };
  };
  const frac = (e, el2, eixo) => { const r2 = el2.getBoundingClientRect(); return eixo === 'x' ? Math.min(1, Math.max(0, (e.clientX - r2.left) / r2.width)) : Math.min(1, Math.max(0, (e.clientY - r2.top) / r2.height)); };
  arrastar(sv, (e) => { s = frac(e, sv, 'x'); v = 1 - frac(e, sv, 'y'); });
  arrastar(tom, (e) => { h = frac(e, tom, 'x') * 359.9; });
  inp.oninput = () => { const t = inp.value.replace(/[^0-9a-f]/gi, '').slice(0, 6); if (t.length === 6) { [h, s, v] = hexParaHsv('#' + t); previa(); } };
  inp.onchange = () => { if (/^[0-9a-f]{6}$/i.test(inp.value.replace('#', ''))) confirmar(); else desenhar(); };
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); inp.onchange(); } };
  conta.onclick = async () => {
    try { const { sRGBHex } = await new window.EyeDropper().open(); [h, s, v] = hexParaHsv(sRGBHex); previa(); confirmar(); } catch {}
  };
  const lista = (eu.coresRecentes?.length ? eu.coresRecentes : CORES).slice(0, 8);
  for (const cor of lista) {
    const b = el('button', 'sc-recente' + (cor.toLowerCase() === eu.cor.toLowerCase() ? ' sel' : ''));
    b.type = 'button'; b.style.background = cor; b.setAttribute('aria-label', 'Usar ' + cor); b.title = cor;
    b.onclick = () => escolherCor('fixa', cor);
    recentes.append(b);
  }
  desenhar();
  return box;
}
function montarCores(box) {
  box.replaceChildren();
  const modo = eu.corModo || 'fixa';
  const opcao = (cls, rotulo, dica, ativo, acao) => {
    const w = el('span', 'cor-opcao');
    const b = el('button', 'cor ' + cls + (ativo ? ' sel' : ''));
    b.type = 'button'; b.dataset.dica = dica; b.setAttribute('aria-label', rotulo);
    b.onclick = acao;
    w.append(b, el('span', 'cor-legenda', rotulo));
    return [w, b];
  };
  const [wAuto, auto] = opcao('cor-auto', 'Auto', 'Cor tirada da sua foto', modo === 'auto', () => escolherCor('auto'));
  auto.append(icone('imagem'));
  if (modo === 'auto') auto.style.background = eu.cor;
  const [wCor, cor] = opcao('cor-escolher', 'Cor', 'Escolher uma cor', modo === 'fixa', () => escolherCor('fixa'));
  cor.style.background = modo === 'fixa' ? eu.cor : eu.corFixa || CORES[0];
  const [wSem] = opcao('cor-sem', 'Transparente', 'Foto de vidro, sem cor', modo === 'nenhuma', () => escolherCor('nenhuma'));
  const linha = el('div', 'cores-modos'); linha.append(wAuto, wCor, wSem);
  box.append(linha);
  if (modo !== 'fixa') return;
  box.append(seletorCor());
}

function renderBvCores() { montarCores($('bv-cores')); }

function renderBvTemas() {
  const box = $('bv-temas');
  box.replaceChildren();
  for (const [k, nome] of temasVisiveis()) {
    const b = el('button', 'tema-opcao' + (eu.tema === k ? ' sel' : ''));
    b.type = 'button'; b.dataset.tema = k;
    const amostra = el('div', 'tema-amostra');
    const im = el('img'); im.src = `img/rvc-${eu.icone === 'auto' ? ICONE_DO_TEMA[k] : iconeAtual()}-128.png`; im.alt = ''; im.className = 'tema-boneco';
    amostra.append(im);
    b.append(amostra, el('span', '', nome));
    b.onclick = () => { eu.tema = k; aplicarAparencia(); salvarEmBreve(); desenharBoasVindas(); };
    box.append(b);
  }
}

async function entrarTesteMic() {
  bv.falou = false; bv.silencioDesde = null;
  estadoBv('bv-estado-mic', '', 'Abrindo o microfone…');
  await ligarMic();
  // lista de microfones (os nomes só aparecem depois da permissão)
  let lista = [];
  try { lista = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const sel = $('bv-sel-mic');
  sel.replaceChildren(new Option('Padrão do Windows', ''));
  for (const d of lista) if (d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications') sel.append(new Option(d.label || 'Microfone', d.deviceId));
  sel.value = [...sel.options].some((o) => o.value === eu.mic) ? eu.mic : '';
  const sai = $('bv-sel-saida');
  sai.replaceChildren(new Option('Padrão do Windows', ''));
  for (const d of lista) if (d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications') sai.append(new Option(d.label || 'Fone ou caixa', d.deviceId));
  sai.value = [...sai.options].some((o) => o.value === eu.saida) ? eu.saida : '';
  clearInterval(bv.relogio);
  if (bv.passo !== 4 || $('boas-vindas').classList.contains('oculto')) return; // já saiu deste passo enquanto o microfone abria
  bv.relogio = setInterval(medidorBv, 50);
}

function sairTesteMic() {
  clearInterval(bv.relogio);
  pararOuvirMic($('bv-ouvir'));
}

function medidorBv() {
  const g = st.micGraph;
  const nivel = g ? Math.max(0, Math.min(1, (g.db + 90) / 80)) : 0;
  $('bv-nivel').style.width = (nivel * 100).toFixed(1) + '%';
  $('bv-linha').style.left = (((eu.sens + 90) / 80) * 100).toFixed(1) + '%';
  if (!g) { estadoBv('bv-estado-mic', 'erro', 'O microfone não abriu.', 'Veja em Windows → Privacidade → Microfone.'); return; }
  const agora = performance.now();
  if (g.db > eu.sens) bv.falou = true;
  if (g.db <= -90) bv.silencioDesde ??= agora; else bv.silencioDesde = null;
  if (bv.silencioDesde != null && agora - bv.silencioDesde > 3000) {
    estadoBv('bv-estado-mic', 'erro', 'Microfone sem som.', 'Verifique se está mudo ou escolha outro.');
  } else if (bv.falou) estadoBv('bv-estado-mic', 'ok', 'Ouvindo você.', '');
  else estadoBv('bv-estado-mic', '', 'Fale alguma coisa…', '');
}

/** Caixa de status (ok/erro/neutra) com bolinha, título e texto. */
function estadoBv(id, tipo, titulo, txt) {
  const box = $(id);
  const chave = tipo + titulo + txt;
  if (box._chave === chave) return;
  box._chave = chave;
  box.className = 'bv-estado' + (tipo ? ' ' + tipo : '');
  const ponto = el('span', 'ponto-on' + (tipo === 'erro' ? ' vermelho' : tipo === 'ok' ? '' : ' cinza'));
  const corpo = el('span');
  corpo.append(el('b', '', titulo));
  if (txt) corpo.append(' ' + txt);
  box.replaceChildren(ponto, corpo);
}

function renderBvPronto() {
  $('bv-grupo').textContent = eu.grupo.nome || GRUPO_PADRAO;
  const pessoas = [...st.presenca.values()];
  const via = eu.conexao === 'ipv6' ? 'IPv6' : eu.conexao === 'meuip' ? 'IP público' : eu.redeVirtual === 'tailscale' ? 'Tailscale' : 'Radmin';
  if (!conectado()) estadoBv('bv-estado-radmin', 'erro', semConexao(), '');
  else estadoBv('bv-estado-radmin', 'ok', `${via} conectado.`, pessoas.length ? `${pessoas.length} online.` : '');
  // sem VPN: escolhe o caminho e cola o código de um amigo aqui mesmo (depois de aparecer, fica até o fim)
  if (!st.rede.ip || ['ipv6', 'meuip'].includes(eu.conexao)) bv.conexao = true;
  $('bv-conexao').classList.toggle('oculto', !bv.conexao);
  for (const b of $('bv-seg-conexao').children) b.classList.toggle('sel', b.dataset.conexao === (['ipv6', 'meuip'].includes(eu.conexao) ? eu.conexao : 'auto'));
  const box = $('bv-amigos');
  box.replaceChildren(...pessoas.slice(0, 12).map((p) => { const d = el('div', 'bv-amigo'); d.append(avatar(p, 'mini'), p.nome); return d; }));
}

function concluirBoasVindas() {
  sairTesteMic();
  eu.inicioFeito = true;
  eu.ultimaVersao = st.versao; // quem acabou de instalar não precisa ver as novidades
  eu.fecharBandeja = $('bv-bandeja').checked;
  eu.avisarMsgs = $('bv-avisos').checked;
  eu.sons = $('bv-sons').checked;
  invoke('definir_fechar', { bandeja: eu.fecharBandeja }).catch(() => {});
  if (st.rede.perfil === 'principal') invoke('autostart', { ligar: $('bv-autostart').checked }).catch((e) => registrar('erro', 'abrir com o Windows: ' + e));
  salvarPerfil().catch(() => {});
  anunciar();
  $('boas-vindas').classList.add('oculto');
  if (!st.sala) pararMic();
  render();
}

function ligarBoasVindas() {
  $('bv-nome').addEventListener('input', () => { if (!bv.tagMexida && !minhaTag()) $('bv-tag').value = normalizarTag($('bv-nome').value); desenharBoasVindas(); });
  $('bv-tag').addEventListener('input', () => { bv.tagMexida = true; $('bv-tag').value = normalizarTag($('bv-tag').value); desenharBoasVindas(); });
  $('bv-tag').addEventListener('keydown', (e) => { if (e.key === 'Enter') irPara(2); });
  $('bv-nome').addEventListener('keydown', (e) => { if (e.key === 'Enter') irPara(2); });
  $('bv-continuar').onclick = () => (bv.passo === 6 ? concluirBoasVindas() : irPara(bv.passo + 1));
  $('bv-voltar').onclick = () => irPara(bv.passo - 1);
  $('bv-pular').onclick = () => irPara(bv.passo + 1);
  $('bv-btn-foto').onclick = () => $('inp-foto').click(); // usa o mesmo seletor de arquivo das Configurações
  $('bv-bio').addEventListener('change', () => { eu.bio = $('bv-bio').value.trim().slice(0, 80); salvarEmBreve(); anunciar(); });
  $('bv-sel-mic').onchange = () => { eu.mic = $('bv-sel-mic').value; salvarEmBreve(); trocarMic(); bv.falou = false; bv.silencioDesde = null; };
  $('bv-ouvir').onclick = () => alternarOuvirMic($('bv-ouvir'));
  for (const b of $('bv-seg-conexao').children) b.onclick = () => {
    if (eu.conexao === b.dataset.conexao) return;
    eu.conexao = b.dataset.conexao; aplicarConexao(); renderBvPronto();
  };
  $('bv-codigo').addEventListener('input', () => $('bv-codigo').classList.remove('erro'));
  $('bv-codigo').onchange = () => {
    const c = $('bv-codigo').value.trim();
    if (!c) return;
    if (!lerCodigo(c)) { $('bv-codigo').classList.add('erro'); return; }
    if (!eu.codigos.includes(c)) eu.codigos = [...eu.codigos, c].slice(-32);
    if (eu.conexao === 'radmin') { eu.conexao = 'auto'; aplicarConexao(); }
    definirAmigos(); salvarEmBreve(); renderBvPronto();
  };
  $('bv-sel-saida').onchange = () => { eu.saida = $('bv-sel-saida').value; salvarEmBreve(); aplicarSaida(); };
  // "abrir com o Windows" só no perfil principal (cópias de teste não entram no registro do Windows)
  $('bv-autostart-linha').classList.toggle('oculto', st.rede.perfil !== 'principal');
}

// ------------------------------------------------------------ configurações
let relogioMedidor = null;

async function abrirConfig(secao = 'perfil') {
  fecharCartaoPerfil();
  cancelarFechamento($('dlg-config'));
  if (!$('dlg-config').open) { som('abrir'); codigoVisivel = false; }
  const d = $('dlg-config');
  mostrarSecao(secao);
  // perfil
  $('inp-nome').value = eu.nome;
  $('inp-bio').value = eu.bio;
  $('bio-cont').textContent = `${eu.bio.length}/80`;
  $('inp-pronomes').value = eu.pronomes || '';
  $('inp-sobre').value = eu.sobre || '';
  $('sobre-cont').textContent = `${(eu.sobre || '').length}/190`;
  renderCores();
  renderPrevia();
  // voz
  $('rng-mic-vol').value = eu.micVol; $('mic-vol-val').textContent = eu.micVol + '%';
  $('rng-sens').value = eu.sens; $('sens-val').textContent = eu.sens + ' dB';
  $('chk-ruido').checked = !!eu.ruido; $('chk-eco').checked = !!eu.eco;
  // aparência
  renderAparencia();
  $('chk-calmo').checked = !!eu.calmo;
  // rede e sobre
  $('inp-amigos').value = eu.amigos.join('\n');
  renderRedeVirtual();
  mostrarMeuCodigo();
  $('btn-copiar-codigo').disabled = !meuCodigo();
  $('inp-codigos').value = (eu.codigos || []).join('\n');
  $('inp-grupo').value = eu.codigoGrupo || '';
  $('btn-copiar-grupo').disabled = !eu.codigoGrupo;
  $('chk-sons').checked = !!eu.sons; $('rng-sons').value = eu.volSons; $('sons-val').textContent = eu.volSons + '%';
  [...$('lista-sons').children].forEach((linha, i) => chave(linha.lastChild, !eu.sonsDesligados.includes(GRUPOS_SOM[i][0])));
  renderSegTecla();
  // aplicativo e sobre
  renderAplicativo();
  $('sobre-versao').textContent = st.versao || '–';
  if (!d.open) { d.classList.toggle("janela", !!st.sala); d.showModal(); } // na chamada: janela sobre o app
  requestAnimationFrame(() => marcarAba(secao));
  await preencherDispositivos();
  if (!eu.nome) setTimeout(() => $('inp-nome').focus(), 60);
}

/** O destaque desliza até a aba escolhida. */
function marcarAba(sec) {
  const b = document.querySelector(`#dlg-config .config-aba[data-sec="${sec}"]`);
  const m = $('config-marcador');
  if (!b || !b.offsetHeight) return;
  const y = b.offsetTop, h = b.offsetHeight, y0 = m._y, h0 = m._h;
  m._y = y; m._h = h;
  m.style.height = h + 'px';
  m.style.transform = `translateY(${y}px)`;
  m.style.opacity = 1;
  // marcador em gota: estica até a aba nova (a ponta da frente vai na frente) e encolhe nela, com um balanço no fim
  if (y0 == null || y0 === y || !m.isConnected) return;
  const desce = y > y0, topo = Math.min(y, y0), alto = Math.max(y + h, y0 + h0) - topo;
  UI.animar(m, [
    { transform: `translateY(${y0}px)`, height: h0 + 'px' },
    { transform: `translateY(${desce ? y0 : topo}px)`, height: alto + 'px', offset: .38 },
    { transform: `translateY(${y}px) scaleX(.94)`, height: h + 'px', offset: .72 },
    { transform: `translateY(${y}px) scaleX(1.02)`, height: h + 'px', offset: .86 },
    { transform: `translateY(${y}px)`, height: h + 'px' },
  ], { duration: 480, easing: 'cubic-bezier(.3,.6,.35,1)' });
}

/** Seu código fica escondido até clicar no olho (alguém olhando a tela ou numa live não vê). Volta a esconder ao abrir de novo. */
let codigoVisivel = false;
/** O código volta a ficar escondido ao trocar de aba, fechar as configurações ou sair da janela. */
function esconderCodigo() { if (codigoVisivel) { codigoVisivel = false; mostrarMeuCodigo(); } }
$('dlg-config').addEventListener('close', esconderCodigo);
addEventListener('blur', esconderCodigo);
function mostrarMeuCodigo() {
  const c = meuCodigo(), b = $('btn-ver-codigo');
  $('meu-codigo').textContent = !c ? (eu.conexao === 'meuip' ? 'sem IP público' : 'sem IPv6') : codigoVisivel ? c : 'RVC-' + '•'.repeat(16);
  $('meu-codigo').classList.toggle('escondido', !!c && !codigoVisivel);
  b.hidden = !c;
  b.replaceChildren(icone(codigoVisivel ? 'olhoOff' : 'olho'));
  b.dataset.dica = codigoVisivel ? 'Esconder' : 'Mostrar';
  b.setAttribute('aria-label', codigoVisivel ? 'Esconder código' : 'Mostrar código');
}
/** O seu cartão no alto da lateral (banner, foto, nome e status); clicar leva ao Meu perfil.
 *  A foto e o banner são reaproveitados ao trocar de aba (refazer recarregava a imagem e piscava em branco). */
function renderCfgEu() {
  const b = $('cfg-eu');
  if (!b) return;
  const ban = b.querySelector(':scope > .ban') || el('span', 'ban'); ban.style.setProperty('--cor', eu.cor);
  const fundo = bannerDe({ eu: true }) ? `center / cover no-repeat url("${eu.banner}")` : gradValido(eu.gradPerfil) ? gradCss(eu.gradPerfil, 135) : '';
  if (ban._fundo !== fundo) { ban._fundo = fundo; ban.style.background = fundo; }
  const nome = pintarNome(el('b', 'nome', eu.nome || 'Sem nome'), { eu: true });
  const txt = el('span', 'txt'); txt.append(nome, el('small', '', eu.bio || STATUS[statusAtual()]));
  const quem = { id: eu.id, eu: true, nome: eu.nome, cor: eu.cor };
  let av = b.querySelector('.cp > .avatar');
  if (av) preencherAvatar(av, quem); else av = avatar(quem, 'g');
  const cp = el('span', 'cp'); cp.append(av, txt);
  b.replaceChildren(ban, cp);
  b.onclick = () => mostrarSecao('perfil');
}
// ícone dentro de cada orbe
Object.assign(ICONES, {
  tema: '<path class="d" d="M12 2a10 10 0 0 0 0 20c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7h2c3.1 0 5.6-2.5 5.6-5.6C22 6 17.5 2 12 2Z"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7h2c3.1 0 5.6-2.5 5.6-5.6C22 6 17.5 2 12 2Z"/><g fill="currentColor" stroke="none"><circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/></g>',
  rede: '<rect class="d" x="9" y="2.5" width="6" height="5.5" rx="1.5"/><rect x="9" y="2.5" width="6" height="5.5" rx="1.5"/><rect class="d" x="3" y="16" width="6" height="5.5" rx="1.5"/><rect x="3" y="16" width="6" height="5.5" rx="1.5"/><rect class="d" x="15" y="16" width="6" height="5.5" rx="1.5"/><rect x="15" y="16" width="6" height="5.5" rx="1.5"/><path d="M12 8v4M6 16v-2h12v2"/>',
  info: '<circle class="d" cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="9.5"/><path d="M12 16v-4.5M12 8h.01"/>',
});
const ICONES_CFG = { perfil: 'pessoa', voz: 'mic', aparencia: 'tema', sons: 'altoFalante', aplicativo: 'engrenagem', rede: 'rede', sobre: 'info' };
for (const o of document.querySelectorAll('.orbe-cfg')) { const n = ICONES_CFG[o.dataset.ic]; if (ICONES[n]) o.append(icone(n)); }
let secaoAtual = 'perfil';
/** Quem está em cada versão: o que cada app já anuncia na rede (online agora) e o que este PC lembrou (últimos 30 dias). Nada sai daqui. */
function renderVersoesGrupo() {
  const box = $('versoes-grupo');
  const porVer = new Map(), conta = (ver, id, nome, on) => { const k = ver || ''; if (!porVer.has(k)) porVer.set(k, []); porVer.get(k).push({ id, nome, on }); };
  conta(st.versao, eu.id, eu.nome, true);
  const vistos = new Set([eu.id]);
  // só quem é do servidor aberto (cada servidor tem a sua lista; no Geral, toda a rede)
  $('rotulo-versoes').textContent = `Versões no ${grupoAtual().nome}`;
  for (const p of st.presenca.values()) if ((!p.teste || souCopiaTeste()) && doServidor(p)) { conta(p.ver, p.id, p.nome, true); vistos.add(p.id); }
  for (const [id, c] of Object.entries(eu.conhecidos)) if (!vistos.has(id) && Date.now() - c.visto < 30 * 86400000 && (noGeral() || c.srvs?.includes(st.srv))) conta(c.ver || '?', id, c.nome, false);
  const num = (v) => (v === '?' ? -2 : v ? v.split('.').map(Number).reduce((a, x) => a * 1000 + x, 0) : -1);
  const linhas = [...porVer.entries()].sort((a, b) => num(b[0]) - num(a[0]));
  const total = linhas.reduce((s, [, l]) => s + l.length, 0), maior = linhas[0]?.[0];
  box.replaceChildren(...linhas.map(([ver, l], i) => {
    const on = l.filter((x) => x.on).length;
    const li = el('div', 'versao-linha');
    const nome = el('span', 'versao-nome'); nome.append(el('b', '', ver === '?' ? 'Desconhecida' : ver || 'Antiga'));
    if (ver && ver !== '?' && ver === maior) nome.append(el('span', 'versao-tag', 'Mais nova'));
    if (ver === st.versao) nome.append(el('span', 'versao-tag voce', 'Você'));
    const barra = el('span', 'versao-barra'), a = el('i', 'on'), b = el('i', 'off');
    barra.append(a, b);
    requestAnimationFrame(() => requestAnimationFrame(() => { a.style.width = (on / total) * 100 + '%'; b.style.width = ((l.length - on) / total) * 100 + '%'; }));
    a.style.transitionDelay = b.style.transitionDelay = i * 60 + 'ms';
    li.append(nome, barra, el('span', 'sub versao-n', `${l.length}${on ? ` · ${on} online` : ''}`));
    li.dataset.dica = l.map((x) => x.nome + (x.on ? '' : ' (offline)')).join(', ');
    return li;
  }));
}
function mostrarSecao(sec) {
  // trocar de seção: desliza do lado certo e toca o vidro baixinho
  const ordem = [...document.querySelectorAll('#dlg-config .config-aba')].map((b) => b.dataset.sec);
  const dir = ordem.indexOf(sec) >= ordem.indexOf(secaoAtual) ? 1 : -1;
  if (sec !== secaoAtual && $('dlg-config').open) som('aba');
  if (sec !== secaoAtual) esconderCodigo();
  secaoAtual = sec;
  renderCfgEu();
  if (sec === 'sobre') { renderVersoesGrupo(); renderNotasSobre(); }
  for (const b of document.querySelectorAll('#dlg-config .config-aba')) b.classList.toggle('sel', b.dataset.sec === sec);
  for (const s of document.querySelectorAll('#dlg-config .config-sec')) {
    const mostrar = s.dataset.sec === sec;
    if (mostrar && s.classList.contains('oculto')) requestAnimationFrame(() => ondaEntrada(s.querySelectorAll(':scope > :not(h2)'), 40, 45, true));
    if (mostrar && s.classList.contains('oculto')) UI.animar(s, [{ opacity: 0, transform: `translateY(${18 * dir}px) scale(.985)`, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)', offset: .6 }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 380, easing: UI.SUAVE });
    s.classList.toggle('oculto', !mostrar);
  }
  marcarAba(sec);
  if (sec === 'aplicativo') renderAplicativo();
  // na aba de voz o microfone fica ligado para o medidor funcionar
  clearInterval(relogioMedidor);
  if (sec === 'voz') {
    ligarMic().then(() => { clearInterval(relogioMedidor); if (secaoAtual === 'voz' && $('dlg-config').open) relogioMedidor = setInterval(desenharMedidor, 50); });
  } else pararOuvirMic();
}

/** Fecha um diálogo com uma animação curta (mais rápida que a de abrir). */
function fecharAnimado(d, valor) {
  if (!d.open || d._fechar) return;
  if (UI.semMovimento()) { d.close(valor); return; }
  const tok = d._fechar = {};
  d.classList.add('fechando');
  const fim = () => {
    if (d._fechar !== tok) return; // reaberto no meio: fica aberto
    d._fechar = null; d.classList.remove('fechando'); d.getAnimations().forEach((a) => a.cancel());
    if (d.open) d.close(valor);
  };
  // em janela (na chamada): o diálogo é do tamanho da tela e transparente; quem encolhe é só a janela de dentro.
  // Encolher o diálogo inteiro, com o desfoque da chamada atrás, engasgava e a janela sumia de uma vez.
  const alvo = d.classList.contains('janela') ? d.querySelector(':scope > .config') || d : d;
  if (alvo !== d) alvo.getAnimations().forEach((a) => a.cancel()); // a animação de abrir ainda segurava o lugar
  UI.animar(alvo, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(.96)' }], { duration: 170, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }).finished.then(() => { if (alvo !== d) alvo.getAnimations().forEach((a) => a.cancel()); fim(); }, fim);
}
/** Abrir de novo enquanto fecha: desfaz a saída. */
function cancelarFechamento(d) {
  if (!d._fechar) return;
  d._fechar = null; d.classList.remove('fechando'); d.getAnimations().forEach((a) => a.cancel());
}

function fecharConfig() {
  som('fechar');
  if (!eu.nome) { mostrarSecao('perfil'); $('inp-nome').focus(); aviso('Escolha um nome.'); return; }
  clearInterval(relogioMedidor);
  pararOuvirMic();
  fecharAnimado($('dlg-config'));
  if (!st.sala) pararMic();
}

function desenharMedidor() {
  const g = st.micGraph;
  const nivel = g ? Math.max(0, Math.min(1, (g.db + 90) / 80)) : 0;
  $('medidor-nivel').style.width = (nivel * 100).toFixed(1) + '%';
  $('medidor-linha').style.left = (((eu.sens + 90) / 80) * 100).toFixed(1) + '%';
  const diag = $('mic-diagnostico');
  const msg = !g ? 'O microfone não abriu. Verifique em Windows → Privacidade → Microfone.'
    : st.avisoMic ? 'Microfone sem som. Verifique se está mudo ou escolha outro.'
    : '';
  diag.textContent = msg;
  diag.classList.toggle('oculto', !msg);
}

/** "Ouvir minha voz": manda o seu microfone (já com volume e sensibilidade) para o seu fone. */
function alternarOuvirMic(botao = $('btn-ouvir-mic')) {
  const g = st.micGraph;
  if (!g) return;
  if (g.eco) { pararOuvirMic(botao); return; }
  g.eco = st.audioCtx.createGain();
  g.eco.gain.value = 1;
  g.porta.connect(g.eco);
  g.eco.connect(st.audioCtx.destination);
  botao.textContent = 'Parar de ouvir';
  botao.classList.add('primario');
}
function pararOuvirMic(botao = $('btn-ouvir-mic')) {
  const g = st.micGraph;
  if (g?.eco) { try { g.porta.disconnect(g.eco); g.eco.disconnect(); } catch {} g.eco = null; }
  for (const b of [botao, $('btn-ouvir-mic'), $('bv-ouvir')]) { b.textContent = 'Ouvir minha voz'; b.classList.remove('primario'); }
}

async function preencherDispositivos() {
  let lista = [];
  try { lista = await navigator.mediaDevices.enumerateDevices(); } catch {}
  const preencher = (sel, tipo, atual, padrao) => {
    sel.replaceChildren(new Option(padrao, ''));
    for (const d of lista) {
      if (d.kind === tipo && d.deviceId !== 'default' && d.deviceId !== 'communications') sel.append(new Option(d.label || 'Dispositivo sem nome', d.deviceId));
    }
    sel.value = [...sel.options].some((o) => o.value === atual) ? atual : '';
  };
  preencher($('sel-mic'), 'audioinput', eu.mic, 'Padrão do Windows');
  preencher($('sel-saida'), 'audiooutput', eu.saida, 'Padrão do Windows');
  preencher($('sel-cam'), 'videoinput', eu.camera, 'Padrão do Windows');
}

/** Saída escolhida em tudo que toca som: vozes, transmissões e o teste do microfone. */
function aplicarSaida() {
  const id = eu.saida || '';
  for (const a of document.querySelectorAll('audio, video')) a.setSinkId?.(id).catch(() => {});
  st.audioCtx?.setSinkId?.(id).catch(() => {});
  ctxSomTela?.setSinkId?.(id).catch(() => {});
  ctxVozes?.setSinkId?.(id).catch(() => {});
  UI.definirSaida(id);
  T.event.emit('saida', id).catch(() => {}); // janelas destacadas da live
}

function renderSegTecla() { for (const b of $('seg-tecla').children) b.classList.toggle('sel', b.dataset.tecla === (eu.somTecla || 'padrao')); }

function renderCores() { montarCores($('cores')); }

/** Prévia do nome em Perfil: a linha como os amigos veem na lista de online, embaixo do cartão (acompanha a rolagem). */
function renderPreviaNome() {
  const box = $('previa-nome');
  if (!box) return;
  const p = { ...eu_comoPessoa(), nome: eu.nome || 'Seu nome' };
  const li = el('li', 'pessoa'), wrap = el('span', 'av-wrap'), av = avatar(p, 'p');
  wrap.append(av, pontoStatus(p.status)); preencherAvatar(av, p);
  const info = el('div', 'info'), nome = pintarNome(el('div', 'nome', p.nome), p, true);
  info.append(nome, el('div', 'onde', linhaPessoa(p)));
  li.append(wrap, info);
  const pl = placaDe(p);
  li.classList.toggle('placa', !!pl);
  if (pl) { li.style.setProperty('--placa', 'url("' + pl + '")'); li._pl = pl; congelarPlaca(li, pl); }
  const ul = el('ul', 'pessoas'); ul.append(li);
  box.replaceChildren(ul);
}
function renderPrevia() {
  renderGradientes();
  renderPreviaNome();
  renderExtrasPerfil();
  renderTagPerfil();
  $('perfil-previa').replaceChildren(montarCartao({ id: eu.id, eu: true, editar: true, nome: eu.nome || 'Seu nome', cor: eu.cor }, false));
  $('btn-foto-tirar').classList.toggle('oculto', !eu.foto);
  // com o mouse em cima, a foto inteira vira o botão de trocar (remover fica no botão ao lado)
  const av = $('perfil-previa').querySelector('.avatar');
  if (av) {
    const tr = el('button', 'trocar-foto'); tr.type = 'button'; tr.setAttribute('aria-label', eu.foto ? 'Trocar foto' : 'Escolher foto');
    tr.append(icone('lapis'), el('span', '', eu.foto ? 'Trocar' : 'Escolher'));
    tr.onclick = (e) => { e.stopPropagation(); $('inp-foto').click(); };
    av.append(tr);
  }
  renderEscolhasFoto('cfg-');
}
/** Tira a foto com uma animação curta (a foto encolhe e some) e depois atualiza. */
async function tirarFoto() {
  const av = $('perfil-previa').querySelector('.avatar');
  const btn = $('btn-foto-tirar');
  if (av && !UI.semMovimento()) {
    const r = av.getBoundingClientRect();
    const fantasma = av.cloneNode(true);
    fantasma.querySelectorAll('button').forEach((b) => b.remove());
    Object.assign(fantasma.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '200', pointerEvents: 'none' });
    (av.closest('dialog') || document.body).append(fantasma);
    UI.animar(fantasma, [{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'scale(.82) rotate(-4deg)', filter: 'blur(6px)' }], { duration: 420, easing: UI.SUAVE })
      .finished.catch(() => {}).then(() => fantasma.remove());
  }
  if (btn && !btn.classList.contains('oculto')) await UI.animar(btn, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 160, easing: UI.SUAVE }).finished.catch(() => {});
  eu.foto = null; eu.fotoId = null;
  await atualizarCorAuto();
  renderCores(); renderPrevia(); salvarEmBreve(); anunciar(); render();
  const novo = $('perfil-previa').querySelector('.avatar');
  UI.animar(novo, [{ transform: 'scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 120, easing: UI.MOLA, fill: 'backwards' });
}

/** Formato da foto (no perfil e na configuração inicial). */
function renderEscolhasFoto(pre) {
  const sw = $(pre + 'sw-borda');
  if (sw) { chave(sw, !eu.semBorda); sw.onclick = () => { eu.semBorda = !eu.semBorda; salvarEmBreve(); anunciar(); render(); renderPrevia(); }; }
  for (const b of $(pre + 'formato').children) {
    b.classList.toggle('sel', (eu.formato || '') === b.dataset.formato);
    b.onclick = () => { eu.formato = b.dataset.formato; salvarEmBreve(); anunciar(); render(); renderPrevia(); renderEscolhasFoto('bv-'); preencherAvatar($('bv-av'), { id: eu.id, eu: true, nome: eu.nome || '?', cor: eu.cor }); };
  }
}

function renderAparencia() {
  const t = $('grp-tema');
  t.replaceChildren();
  for (const [k, nome] of temasVisiveis()) {
    const b = el('button', 'tema-opcao' + (eu.tema === k ? ' sel' : ''));
    b.type = 'button'; b.dataset.tema = k;
    b.append(el('div', 'tema-amostra'), el('span', '', nome));
    b.onclick = () => { eu.tema = k; aplicarAparencia(); renderAparencia(); salvarEmBreve(); };
    t.append(b);
  }
  renderPers();
  renderGradeBolhas();
  const i = $('grp-icone');
  i.replaceChildren();
  for (const [k, nome] of ICONES_APP) {
    const b = el('button', 'icone-opcao' + (eu.icone === k ? ' sel' : ''));
    b.type = 'button'; b.title = nome;
    const img = el('img'); img.src = `img/rvc-${k === 'auto' ? ICONE_DO_TEMA[eu.tema] || 'azul' : k}-128.png`; img.alt = nome;
    b.append(img);
    if (k === 'auto') { b.classList.add('auto'); b.append(el('span', 'icone-rotulo', 'Auto')); }
    b.onclick = () => { eu.icone = k; eu.iconeEscolhido = true; aplicarAparencia(); renderAparencia(); salvarEmBreve(); };
    i.append(b);
  }
}

/** Imagem do PC: corta no centro, reduz para 160×160 e guarda como JPEG (poucos KB). */
/** Janela "Ajustar foto": arrastar para mover, rodinha ou barra para aproximar. Devolve o recorte (ou null). */
function ajustarFoto(bmp, formato = '', titulo = 'Ajustar foto', botao = 'Salvar') {
  return new Promise((pronto) => {
    const W = bmp.width, H = bmp.height, base = Math.min(W, H);
    let zoom = 1, cx = W / 2, cy = H / 2;
    const d = el('dialog', 'dlg-pequeno dlg-recorte');
    const f = el('form', 'dlg'); f.method = 'dialog';
    const cv = el('canvas', 'recorte-cv'); const T = 280, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = cv.height = T * dpr;
    const zoomR = el('input'); zoomR.type = 'range'; zoomR.min = '1'; zoomR.max = '4'; zoomR.step = '0.01'; zoomR.value = '1'; zoomR.setAttribute('aria-label', 'Zoom');
    const linhaZoom = el('div', 'recorte-zoom'); linhaZoom.append(el('span', '', '−'), zoomR, el('span', '', '+'));
    const acoes = el('div', 'acoes');
    const cancelar = el('button', 'btn', 'Cancelar'); cancelar.value = 'cancelar';
    const ok = el('button', 'btn primario', botao); ok.value = 'ok';
    acoes.append(cancelar, ok);
    f.append(el('h2', '', titulo), cv, linhaZoom, acoes);
    d.append(f); document.body.append(d);
    const g = cv.getContext('2d');
    const lado = () => base / zoom;
    const prender = () => { const l = lado() / 2; cx = Math.min(W - l, Math.max(l, cx)); cy = Math.min(H - l, Math.max(l, cy)); };
    const desenhar = () => {
      prender();
      const l = lado();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, T, T);
      g.imageSmoothingQuality = 'high';
      g.drawImage(bmp, cx - l / 2, cy - l / 2, l, l, 0, 0, T, T);
      // fora do formato da foto fica escurecido
      g.fillStyle = 'rgba(10,18,30,.5)';
      g.beginPath(); g.rect(0, 0, T, T);
      if (formato === 'redondo') g.arc(T / 2, T / 2, T / 2 - 4, 0, Math.PI * 2, true);
      else g.roundRect(4, 4, T - 8, T - 8, formato === 'fig' ? 6 : T * 0.22);
      g.fill('evenodd');
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5;
      g.beginPath();
      if (formato === 'redondo') g.arc(T / 2, T / 2, T / 2 - 4, 0, Math.PI * 2); else g.roundRect(4, 4, T - 8, T - 8, formato === 'fig' ? 6 : T * 0.22);
      g.stroke();
    };
    let arrasto = null;
    cv.onpointerdown = (e) => { arrasto = { x: e.clientX, y: e.clientY, cx, cy }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (!arrasto) return; const k = lado() / T; cx = arrasto.cx - (e.clientX - arrasto.x) * k; cy = arrasto.cy - (e.clientY - arrasto.y) * k; desenhar(); };
    cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = () => { arrasto = null; };
    cv.onwheel = (e) => { e.preventDefault(); zoom = Math.min(4, Math.max(1, zoom * Math.pow(1.0015, -e.deltaY))); zoomR.value = String(zoom); desenhar(); };
    zoomR.oninput = () => { zoom = +zoomR.value; desenhar(); };
    d.onclose = () => {
      const l = lado();
      pronto(d.returnValue === 'ok' ? { x: cx - l / 2, y: cy - l / 2, lado: l } : null);
      d.remove();
    };
    desenhar();
    d.showModal();
  });
}

async function processarImagem(arquivo, fundo, formato = eu.formato) {
  if (!arquivo) return null;
  if (arquivo.size > 15 * 1024 * 1024) { aviso('Imagem grande demais (máximo 15 MB).', true); return null; }
  try {
    const bmp = await createImageBitmap(arquivo);
    const corte = await ajustarFoto(bmp, formato);
    if (!corte) { bmp.close(); return null; } // cancelou
    const cv = document.createElement('canvas');
    cv.width = cv.height = 160;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, corte.x, corte.y, corte.lado, corte.lado, 0, 0, 160, 160);
    bmp.close();
    // WebP sempre (menor que JPEG, e o PNG transparente continua transparente). Foto comum ganha o fundo da cor.
    const px = g.getImageData(0, 0, 160, 160).data;
    let transparente = false;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { transparente = true; break; }
    if (!transparente) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = fundo; g.fillRect(0, 0, 160, 160); }
    const foto = cv.toDataURL('image/webp', transparente ? 0.9 : 0.86);
    return { foto, fotoId: await idDaFoto(foto), transparente };
  } catch { aviso('Não foi possível abrir a imagem.', true); return null; }
}

/** Arquivo -> "data:" (para GIF, que vai inteiro e continua animado). */
const lerComoUrl = (f) => new Promise((ok, erro) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = erro; l.readAsDataURL(f); });
const idAleatorio = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function escolherFoto(arquivo) {
  // GIF: pequeno vai como está; grande é refeito menor, ainda animado (só se não couber vira foto parada)
  if (arquivo?.type === 'image/gif') {
    const url = arquivo.size <= 140000 ? await lerComoUrl(arquivo) : await gifMenor(arquivo, [[128, 128], [112, 112], [96, 96], [80, 80]], 195000);
    if (url) {
      eu.foto = url; eu.fotoId = idAleatorio();
      renderCores(); renderPrevia(); salvarEmBreve(); anunciar(); render();
      return;
    }
    aviso('GIF grande demais: a foto fica estática.');
  }
  const r = await processarImagem(arquivo, eu.cor);
  if (!r) return;
  eu.foto = r.foto; eu.fotoId = r.fotoId;
  if (r.transparente) eu.semBorda = true; // PNG recortado: a borda em volta de um desenho sem fundo fica estranha (dá para ligar de novo na moldura)
  await atualizarCorAuto();
  renderCores(); renderPrevia(); salvarEmBreve(); anunciar(); render();
  if (!$('boas-vindas').classList.contains('oculto')) desenharBoasVindas();
}

// ------------------------------------------------------------ aba Aplicativo
/** Aba do meio: uma chave para cada parte (Ao vivo, Mensagens novas, Eventos, Quem chegou). */
function renderMeioCfg() {
  const box = $('cfg-meio'), m = opcoesMeio();
  if (!box) return;
  if (!box.childElementCount) {
    for (const [k, nome] of MEIO) {
      const l = el('div', 'opcao-linha');
      const rot = el('span', '', nome);
      const b = el('button', 'sw'); b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', nome); b.dataset.meio = k;
      b.onclick = () => { m[k] = !m[k]; salvarEmBreve(); renderMeioCfg(); render(); };
      // desenhinho do que aparece no meio, para saber o que é cada um
      const mm = el('span', 'mini-meio mm-' + k); mm.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 4; i++) mm.append(el('i'));
      const nomeBox = el('span', 'mm-nome'); nomeBox.append(mm, rot);
      l.append(nomeBox, b); box.append(l);
    }
  }
  for (const b of box.querySelectorAll('[data-meio]')) { chave(b, m[b.dataset.meio]); b.closest('.opcao-linha').classList.toggle('mm-off', !m[b.dataset.meio]); }
}
// ------------------------------------------------------------ perfil: banner, moldura e fonte do nome
function mudouExtras() { salvarEmBreve(); anunciar(); renderPrevia(); render(); }
/** A sua bolha de conversa: um botão de amostra para cada modelo (todos veem a que você escolher). */
function renderGradeBolhas() {
  const box = $('grade-bolhas');
  if (!box) return;
  if (!box.childElementCount) for (const [k, nome] of BOLHAS_MSG) {
    const b = el('button', 'amostra-bolha'); b.type = 'button'; b.dataset.bolha = k;
    const m = el('div', 'msg minha bol-' + k), corpo = el('div', 'corpo'); corpo.append(el('p', '', 'Olá')); m.append(corpo);
    if (k === 'pers') { b._amostra = m; b.classList.add('criar'); }
    b.append(el('span', 'nm', nome), m);
    b.onclick = () => { eu.estiloBolha = k; if (eu.estiloMsg !== 'bolhas') eu.estiloMsg = 'bolhas'; aplicarAparencia(); salvarEmBreve(); anunciar(); renderGradeBolhas(); renderConversas(); };
    box.append(b);
  }
  for (const b of box.children) b.classList.toggle('sel', b.dataset.bolha === (bolhaValida(eu.estiloBolha) || 'vidro'));
  $('caixas-cfg').classList.toggle('oculto', eu.estiloMsg !== 'bolhas');
  renderPreviaChat();
  const amostra = box.querySelector('[data-bolha="pers"]')._amostra;
  pintarBolhaPers(amostra, eu.bolhaPers);
  // editor da bolha montada: aparece com "A minha" escolhida
  const edt = $('bolha-pers-editor'), on = eu.estiloBolha === 'pers';
  edt.classList.toggle('oculto', !on);
  if (!on) return;
  const bp = eu.bolhaPers = bolhaPersValida(eu.bolhaPers) || { ...BOLHA_PERS_PADRAO };
  // a prévia (as duas mensagens em cima) acompanha enquanto mexe; a conversa e os outros, ao soltar
  const mudou = (fim = true) => { pintarBolhaPers(amostra, bp); renderPreviaChat(); if (fim) { salvarEmBreve(); anunciar(); renderConversas(); } };
  for (const [id, campo] of [['bp-c1', 'c1'], ['bp-c2', 'c2'], ['bp-texto', 'texto'], ['bp-borda', 'borda']]) { if (!corAberta($(id).parentElement)) $(id).value = bp[campo]; ligarCor($(id), (v, fim) => { bp[campo] = v; mudou(fim); }); }
  const formas = $('bp-forma');
  if (!formas.childElementCount) for (const [f, nome] of FORMAS_BOLHA) { const s = el('button', 'segmento', nome); s.type = 'button'; s.dataset.forma = f; formas.append(s); }
  for (const s of formas.children) { s.classList.toggle('sel', s.dataset.forma === bp.forma); s.onclick = () => { bp.forma = s.dataset.forma; mudou(); renderGradeBolhas(); }; }
  chave($('bp-brilho'), bp.brilho); $('bp-brilho').onclick = () => { bp.brilho = !bp.brilho; chave($('bp-brilho'), bp.brilho); mudou(); };
}
function renderExtrasPerfil() {
  const box = $('cfg-moldura');
  if (!box) return;
  // cada opção mostra a sua foto com aquela moldura; "Sem borda" é a foto solta (combina com PNG transparente)
  const atual = eu.semBorda ? 'sem' : molduraValida(eu.moldura);
  const fam = (m) => (m || '').replace(/-b$/, '');
  const opcao = (k, nome, mo) => {
    const b = el('button', 'opcao-moldura' + (atual === mo ? ' sel' : '')); b.type = 'button'; b.dataset.moldura = mo;
    const a = avatar({ ...eu, eu: true }, 'g');
    aplicarMoldura(a, mo.startsWith('neon') && eu.molduraCor ? mo + ':' + eu.molduraCor : mo);
    a.classList.toggle('sem-borda', k === 'sem' && !!fotoDe({ eu: true }));
    a._chave = null;
    b.append(a, el('span', '', nome));
    return b;
  };
  const escolher = (k, mo) => { eu.semBorda = k === 'sem'; eu.moldura = k === 'sem' ? '' : mo; mudouExtras(); renderExtrasPerfil(); };
  const nMold = MOLDURAS.length + 1;
  box.style.setProperty('--todas', nMold); box.style.setProperty('--meia', Math.ceil(nMold / 2));
  box.replaceChildren(...[['sem', 'Sem borda'], ...MOLDURAS].map(([k, nome]) => {
    // cada moldura mostra a versão escolhida (A ou B); segurar o clique abre as duas
    const mo = k && fam(atual) === k ? atual : k;
    const b = opcao(k, nome, mo === 'sem' ? '' : mo);
    if (k === 'sem') b.classList.toggle('sel', atual === 'sem');
    let segurou = false, relogio = null;
    if (k && k !== 'sem') {
      b.dataset.dica = 'Segure: versão A ou B';
      b.onpointerdown = (e) => {
        if (e.button !== 0) return;
        segurou = false; clearTimeout(relogio);
        relogio = setTimeout(() => {
          segurou = true;
          const linha = el('div', 'variantes-moldura');
          for (const [v, rot] of [[k, nome + ' A'], [k + '-b', nome + ' B']]) {
            const o = opcao(k, rot, v);
            o.onclick = () => { UI.fecharMenu(); escolher(k, v); };
            linha.append(o);
          }
          UI.abrirMenu({ ancora: b }, [{ elemento: linha }]);
        }, 450);
      };
      b.onpointerup = b.onpointerleave = () => clearTimeout(relogio);
    }
    b.onclick = () => { if (segurou) { segurou = false; return; } escolher(k, mo); };
    return b;
  }));
  // cor do neon: bolinhas embaixo da grade, só com o neon escolhido
  const cores = $('cfg-moldura-cor');
  cores.classList.toggle('oculto', fam(atual) !== 'neon');
  cores.replaceChildren(...[null, ...CORES_NEON].map((c) => {
    const b = el('button', 'cor-rastro' + ((eu.molduraCor || null) === c ? ' sel' : '')); b.type = 'button';
    if (c) { b.style.background = c; b.style.setProperty('--c', c); } else { b.dataset.cor = 'auto'; b.dataset.dica = 'Original'; }
    b.setAttribute('aria-label', c ? 'Cor ' + c : 'Original');
    b.onclick = () => { eu.molduraCor = c || undefined; mudouExtras(); renderExtrasPerfil(); };
    return b;
  }));

  const ef = $('cfg-efeito');
  if (!ef.childElementCount) for (const [k, nome] of EFEITOS_PERFIL) {
    const b = el('button', 'segmento', nome); b.type = 'button'; b.dataset.efeito = k;
    b.onclick = () => {
      eu.efeitoPerfil = efeitoValido(k); mudouExtras(); renderExtrasPerfil();
      const c = $('perfil-previa').querySelector('.perfil-cartao');
      if (c) tocarEfeitoPerfil(c, eu.efeitoPerfil);
    };
    ef.append(b);
  }
  for (const b of ef.children) b.classList.toggle('sel', b.dataset.efeito === efeitoValido(eu.efeitoPerfil));
  const sel = $('sel-fonte-nome');
  if (!sel.options.length) for (const [k, nome, fam] of FONTES_NOME) { const o = new Option(nome, k); if (fam) o.style.fontFamily = fam; sel.append(o); }
  sel.value = fonteValida(eu.fonteNome);
  $('btn-banner-tirar').classList.toggle('oculto', !bannerValido(eu.banner));
  chave($('sw-placa'), eu.placa);
  const img = bannerValido(eu.placaImg);
  $('linha-placa-img').classList.toggle('oculto', !eu.placa);
  $('btn-placa-img').textContent = img ? 'Trocar imagem' : 'Outra imagem';
  $('btn-placa-img').dataset.dica = img ? '' : 'Sem imagem, usa o banner';
  $('btn-placa-tirar').classList.toggle('oculto', !img);
}
/** Banner: GIF pequeno vai inteiro (animado); imagem parada é cortada em 3:1 e vira WebP. */
// ------------------------------------------------------------ GIF animado menor
// Foto e banner viajam pela rede inteiros, com limite de tamanho: um GIF grande é refeito em tamanho menor
// (e, se preciso, com menos quadros) até caber, sem perder a animação. Lê com o ImageDecoder do WebView2
// e grava um GIF novo com paleta fixa de 252 cores e pontilhado leve.
async function gifMenor(arquivo, tamanhos, limite) {
  if (typeof ImageDecoder === 'undefined' || arquivo.size > 40 * 1024 * 1024) return null;
  let quadros;
  try {
    aviso('Preparando o GIF…');
    const dec = new ImageDecoder({ data: await arquivo.arrayBuffer(), type: 'image/gif' });
    await dec.tracks.ready;
    const n = Math.min(dec.tracks.selectedTrack.frameCount, 300);
    quadros = [];
    // cada quadro já vai para o tamanho maior pedido (um GIF grande com 300 quadros inteiros passava de 2 GB de memória)
    const [W0, H0] = tamanhos[0];
    for (let i = 0; i < n; i++) {
      const { image } = await dec.decode({ frameIndex: i }), iw = image.displayWidth, ih = image.displayHeight, k = Math.min(1, Math.max(W0 / iw, H0 / ih));
      const ms = Math.max(20, (image.duration || 100000) / 1000);
      try { quadros.push({ img: await createImageBitmap(image, { resizeWidth: Math.max(1, Math.round(iw * k)), resizeHeight: Math.max(1, Math.round(ih * k)), resizeQuality: 'medium' }), ms }); } finally { image.close(); }
    }
    dec.close();
    for (const [W, H] of tamanhos) {
      for (const passo of [1, 2, 3, 4]) {
        const usados = [];
        for (let i = 0; i < quadros.length; i += passo) usados.push({ img: quadros[i].img, ms: quadros.slice(i, i + passo).reduce((s, q) => s + q.ms, 0) });
        if (usados.length > 120) continue;
        const bytes = gravarGif(usados, W, H);
        const url = 'data:image/gif;base64,' + base64DeBytes(bytes);
        if (url.length < limite) return url;
      }
    }
    return null;
  } catch { return null; }
  finally { for (const q of quadros || []) q.img.close(); }
}
const base64DeBytes = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
function gravarGif(quadros, W, H) {
  const out = [], u16 = (v) => out.push(v & 255, (v >> 8) & 255), txt = (s) => { for (const ch of s) out.push(ch.charCodeAt(0)); };
  txt('GIF89a'); u16(W); u16(H); out.push(0xf7, 0, 0);
  // paleta fixa: 6 níveis de vermelho, 7 de verde, 6 de azul (252 cores); a 255 é a transparente
  for (let i = 0; i < 256; i++) { const r = Math.floor(i / 42), g = Math.floor(i / 6) % 7, b = i % 6; out.push(...(i < 252 ? [r * 51, Math.round(g * 42.5), b * 51] : [0, 0, 0])); }
  out.push(0x21, 0xff, 11); txt('NETSCAPE2.0'); out.push(3, 1, 0, 0, 0); // repete para sempre
  const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (const { img, ms } of quadros) {
    g.clearRect(0, 0, W, H);
    const iw = img.displayWidth ?? img.width, ih = img.displayHeight ?? img.height, k = Math.max(W / iw, H / ih);
    g.drawImage(img, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k);
    const px = g.getImageData(0, 0, W, H).data, idx = new Uint8Array(W * H);
    let transp = false;
    for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
      const o = p * 4;
      if (px[o + 3] < 128) { idx[p] = 255; transp = true; continue; }
      const d = (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) / 16;
      const q = (v, n) => Math.max(0, Math.min(n, Math.round(v / 255 * n + d * 0.9)));
      idx[p] = q(px[o], 5) * 42 + q(px[o + 1], 6) * 6 + q(px[o + 2], 5);
    }
    out.push(0x21, 0xf9, 4, (2 << 2) | (transp ? 1 : 0)); u16(Math.round(ms / 10)); out.push(255, 0);
    out.push(0x2c); u16(0); u16(0); u16(W); u16(H); out.push(0, 8);
    const dados = lzwGif(idx);
    for (let i = 0; i < dados.length; i += 255) { const blk = dados.slice(i, i + 255); out.push(blk.length, ...blk); }
    out.push(0);
  }
  out.push(0x3b);
  return new Uint8Array(out);
}
function lzwGif(idx) {
  const out = [], limpar = 256, fim = 257;
  let tam = 9, prox = 258, dic = new Map(), acc = 0, nb = 0;
  const emitir = (c) => { acc |= c << nb; nb += tam; while (nb >= 8) { out.push(acc & 255); acc >>>= 8; nb -= 8; } };
  emitir(limpar);
  let atual = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], chave = atual * 256 + k, v = dic.get(chave);
    if (v !== undefined) { atual = v; continue; }
    emitir(atual);
    if (prox === 4096) { emitir(limpar); dic = new Map(); prox = 258; tam = 9; }
    else { if (prox >= 1 << tam) tam++; dic.set(chave, prox++); }
    atual = k;
  }
  emitir(atual); emitir(fim);
  if (nb > 0) out.push(acc & 255);
  return out;
}

async function escolherBanner(arquivo, campo = 'banner') {
  if (!arquivo) return;
  try {
    const gif = arquivo.type !== 'image/gif' ? null : arquivo.size <= 260000 ? await lerComoUrl(arquivo) : await gifMenor(arquivo, [[600, 200], [480, 160], [390, 130], [300, 100]], 355000);
    if (gif) {
      eu[campo] = gif;
    } else {
      if (arquivo.type === 'image/gif') aviso('GIF grande demais: a imagem fica estática.');
      const bmp = await createImageBitmap(arquivo);
      const W = 900, H = 300, c = el('canvas'); c.width = W; c.height = H;
      const k = Math.max(W / bmp.width, H / bmp.height), w = bmp.width * k, h = bmp.height * k;
      c.getContext('2d').drawImage(bmp, (W - w) / 2, (H - h) / 2, w, h); bmp.close();
      let q = .86, url = c.toDataURL('image/webp', q);
      while (url.length >= 360000 && q > .4) { q -= .12; url = c.toDataURL('image/webp', q); }
      eu[campo] = url;
    }
    if (!bannerValido(eu[campo])) { eu[campo] = null; aviso('Imagem inválida.', true); return; }
    eu[campo + 'Id'] = idAleatorio();
    mudouExtras();
  } catch { aviso('Não foi possível abrir a imagem.', true); }
}
function chave(botao, ligada) { botao.classList.toggle('on', !!ligada); botao.setAttribute('aria-checked', String(!!ligada)); }

function textoBusca() {
  if (!st.ultimaBusca) return `Versão ${st.versao}`;
  const h = new Date(st.ultimaBusca).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit' });
  return st.atualizacao ? `Versão ${st.atualizacao.versao} disponível` : st.buildNovo ? `Melhorias na ${st.versao} · verificado às ${h}` : `Versão ${st.versao} · verificado às ${h}`;
}

// bandeiras do idioma (desenho fixo, daqui mesmo)
const BANDEIRAS = {
  pt: '<svg viewBox="0 0 30 21"><rect width="30" height="21" fill="#009c3b"/><path d="M15 2.4 27.6 10.5 15 18.6 2.4 10.5z" fill="#ffdf00"/><circle cx="15" cy="10.5" r="5.1" fill="#002776"/><path d="M10.1 9.6c3.4-1.3 6.9-.8 9.8 1.4" stroke="#fff" stroke-width="1" fill="none"/></svg>',
  en: '<svg viewBox="0 0 30 21"><rect width="30" height="21" fill="#b22234"/>' + [1, 3, 5, 7, 9, 11].map((i) => `<rect y="${(i * 21 / 13).toFixed(2)}" width="30" height="${(21 / 13).toFixed(2)}" fill="#fff"/>`).join('') +
    '<rect width="12.5" height="11.3" fill="#3c3b6e"/>' + [...Array(20)].map((_, i) => `<circle cx="${1.6 + (i % 5) * 2.3 + (Math.floor(i / 5) % 2) * 1.15}" cy="${1.5 + Math.floor(i / 5) * 2.7}" r=".55" fill="#fff"/>`).join('') + '</svg>',
};
function montarIdioma(box) {
  box.replaceChildren();
  for (const [v, nome] of [['pt', 'Português'], ['en', 'English']]) {
    const b = el('button', 'bandeira'); b.type = 'button'; b.dataset.v = v; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', nome); b.dataset.dica = nome;
    const pano = el('span', 'pano'); pano.innerHTML = BANDEIRAS[v];
    const rot = el('span', 'rot', nome); rot.translate = false;
    b.append(pano, rot);
    b.onclick = () => { b.classList.remove('acenando'); void b.offsetWidth; b.classList.add('acenando'); if (eu.idioma !== v) trocarIdioma(v); };
    box.append(b);
  }
  marcarIdioma();
}
function marcarIdioma() {
  for (const b of document.querySelectorAll('.bandeira')) { const on = b.dataset.v === eu.idioma; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
}

/** Português ou inglês: troca na hora, sem reiniciar. */
function trocarIdioma(v) {
  eu.idioma = v === 'en' ? 'en' : 'pt';
  marcarIdioma();
  aplicarIdioma();
  salvarEmBreve();
  render();
  if (noInicio) forcarInicio();
}

/** Armazenamento: quanto cada parte ocupa (barra colorida); arquivos e perfis guardados, um por um. */
const armazAberto = new Set(); // listas abertas (continuam abertas ao redesenhar)
async function renderArmazenamento() {
  const box = $('armaz');
  const u = await invoke('armazenamento_uso').catch(() => null);
  if (!u) { box.replaceChildren(); return; }
  const partes = [['conversas', 'Conversas', '#1b8be0'], ['anexos', 'Arquivos', '#2fb36d'], ['fotos', 'Perfis guardados', '#e08a10']];
  const total = partes.reduce((s, [k]) => s + u[k], 0);
  const topo = el('div', 'armaz-topo'); topo.append(el('b', '', tamanho(total)), el('small', '', 'neste PC'));
  const barra = el('div', 'armaz-barra');
  const fatias = partes.map(([k, , c]) => { const s = el('span'); s.style.background = c; barra.append(s); return [s, total ? Math.max(u[k] / total, u[k] ? .01 : 0) : 0]; });
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const [s, f] of fatias) s.style.flexGrow = f; }));
  const linhas = partes.flatMap(([k, nome, c]) => {
    const l = el('div', 'opcao-linha'), i = el('i'); i.style.background = c;
    const t = el(k === 'conversas' || !u[k] ? 'span' : 'button', 'armaz-leg');
    t.append(i, nome);
    l.append(t, el('span', 'sub armaz-tam', tamanho(u[k])));
    if (t.tagName !== 'BUTTON') return [l];
    t.type = 'button'; t.classList.add('expandir'); t.append(el('span', 'seta', '▸'));
    const lista = el('div', 'armaz-lista' + (armazAberto.has(k) ? '' : ' oculto'));
    t.setAttribute('aria-expanded', String(armazAberto.has(k)));
    t.onclick = () => {
      const abrir = !armazAberto.has(k);
      if (abrir) armazAberto.add(k); else armazAberto.delete(k);
      t.setAttribute('aria-expanded', String(abrir)); lista.classList.toggle('oculto', !abrir);
      if (abrir) { encherListaArmaz(k, lista); UI.animar(lista, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: UI.SUAVE }); }
    };
    if (armazAberto.has(k)) encherListaArmaz(k, lista);
    return [l, lista];
  });
  box.replaceChildren(topo, barra, ...linhas);
}
const armazVer = { ordem: 'ts', tipo: 'tudo' }; // como a galeria de arquivos está ordenada e filtrada
const tipoAnexo = (x) => { const t = String(x.mime || '').split('/')[0]; return t === 'image' || t === 'video' ? t : 'outro'; };
/** Arquivos em galeria (miniaturas, ordem e filtro); perfis guardados em lista. Cada um com o botão de apagar. */
async function encherListaArmaz(k, lista) {
  const itens = k === 'anexos' ? await invoke('armazenamento_lista', { eu: eu.id }).catch(() => []) : await invoke('perfis_guardados').catch(() => []);
  const apagarBtn = (x, nome, dica, alvo) => {
    const b = el('button', 'gota pequena armaz-x'); b.type = 'button'; b.append(icone('lixo'));
    b.dataset.dica = dica; b.setAttribute('aria-label', 'Apagar ' + nome);
    b.onclick = async (e) => {
      e.stopPropagation();
      const n = await invoke(k === 'anexos' ? 'armazenamento_apagar' : 'perfil_guardado_apagar', k === 'anexos' ? { nome: x.nome } : { id: x.id }).catch(() => null);
      if (n == null) return aviso('Não foi possível apagar.', true);
      if (k === 'anexos') { temAnexo.delete(x.nome); renderConversas(); }
      som('fechar');
      const a = UI.animar(alvo, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.8)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
      (a.finished || Promise.resolve()).catch(() => {}).then(() => renderArmazenamento());
    };
    return b;
  };
  if (k !== 'anexos') {
    const linhas = itens.slice(0, 500).map((x) => {
      const l = el('div', 'armaz-item'), p = st.presenca.get(x.id) || eu.conhecidos[x.id] || {}, nome = p.nome || 'Desconhecido';
      const t = el('span', 'armaz-item-t'); t.append(el('b', '', nome), el('small', '', `${tamanho(x.tam)} · ${dataCompleta(x.ts)}`));
      l.append(avatar({ ...p, id: x.id, nome }, 'p'), t, apagarBtn(x, nome, 'Apagar foto e banner', l));
      return l;
    });
    lista.replaceChildren(...(linhas.length ? linhas : [el('div', 'sub armaz-vazio', 'Nada guardado')]));
    return;
  }
  // barra da galeria: ordem e tipo
  const seg = (opcoes, campo) => {
    const s = el('div', 'segmentos');
    for (const [v, txt] of opcoes) {
      const b = el('button', 'segmento' + (armazVer[campo] === v ? ' sel' : ''), txt); b.type = 'button';
      b.onclick = () => { armazVer[campo] = v; encherListaArmaz(k, lista); };
      s.append(b);
    }
    return s;
  };
  const topo = el('div', 'armaz-filtros');
  topo.append(seg([['ts', 'Recentes'], ['tam', 'Maiores']], 'ordem'), seg([['tudo', 'Tudo'], ['image', 'Imagens'], ['video', 'Vídeos'], ['outro', 'Outros']], 'tipo'));
  const vis = itens.filter((x) => armazVer.tipo === 'tudo' || tipoAnexo(x) === armazVer.tipo).sort((a, b) => (armazVer.ordem === 'tam' ? b.tam - a.tam : b.ts - a.ts));
  const grade = el('div', 'armaz-grade');
  for (const x of vis.slice(0, 300)) {
    const nome = x.original || 'Arquivo', tipo = tipoAnexo(x);
    const c = el('div', 'armaz-tile'); c.dataset.dica = nome + '|' + dataCompleta(x.ts) + (x.meu ? ' · enviado por você' : '');
    const prev = el('div', 'armaz-mini');
    if (tipo === 'image') { const img = el('img'); img.loading = 'lazy'; img.alt = ''; img.src = 'http://anexo.localhost/' + x.nome; prev.append(img); }
    else if (tipo === 'video') { const v = el('video'); v.muted = true; v.preload = 'metadata'; v.src = 'http://anexo.localhost/' + x.nome + '#t=0.5'; prev.append(v, el('span', 'armaz-play')); prev.lastChild.append(icone('play')); }
    else prev.append(el('span', 'armaz-ext', (nome.includes('.') ? nome.split('.').pop() : '?').slice(0, 4).toUpperCase()));
    const pe = el('div', 'armaz-pe'); pe.append(el('b', '', nome), el('small', '', tamanho(x.tam)));
    // clicar abre: imagem no visualizador do app; vídeo e o resto no programa do Windows
    c.onclick = () => {
      if (tipo === 'image') abrirImagem(null, { id: 'armaz-' + x.nome, de: eu.id, nome: x.meu ? eu.nome : '', ts: x.ts, anexo: { nome: x.nome, original: nome, tam: x.tam, mime: 'image/' } });
      else invoke('anexo_abrir', { nome: x.nome, pasta: false }).catch(() => aviso('Não foi possível abrir.', true));
    };
    c.append(prev, pe, apagarBtn(x, nome, x.meu ? 'Apagar|Quem ainda não baixou não consegue mais' : 'Apagar|Baixa de novo de quem ainda tiver', c));
    grade.append(c);
  }
  const fim = [];
  if (itens.some((x) => !x.meu)) {
    const b = el('button', 'btn pequeno fantasma armaz-todos', 'Apagar recebidos'); b.type = 'button'; b.dataset.dica = 'As mensagens continuam|O arquivo baixa de novo de quem ainda tiver. Os que você mandou ficam.';
    b.onclick = async () => {
      if (!(await confirmar('Apagar os arquivos recebidos?', 'As mensagens continuam.', 'Apagar'))) return;
      const n = await invoke('armazenamento_apagar_anexos', { eu: eu.id }).catch(() => 0);
      temAnexo.clear(); aviso(`${tamanho(n)} liberados.`, 'ok'); renderArmazenamento(); renderConversas();
    };
    fim.push(b);
  }
  lista.replaceChildren(topo, vis.length ? grade : el('div', 'sub armaz-vazio', 'Nada aqui'), ...fim);
}

async function renderAplicativo() {
  renderArmazenamento();
  marcarIdioma();
  chave($('sw-bandeja'), eu.fecharBandeja !== false);
  chave($('sw-atalhos-num'), eu.atalhosNum !== false);
  $('sel-conexao').value = eu.conexao || 'auto';
  chave($('sw-avisos'), eu.avisarMsgs !== false);
  chave($('sw-atv'), eu.mostrarAtv !== false);
  $('inp-giphy').value = chaveGiphy();
  chave($('sw-previas'), eu.previaLinks !== false);
  chave($('sw-leitura'), eu.confirmaLeitura !== false);
  chave($('sw-live-auto'), eu.liveAuto === true);
  chave($('sw-auto'), eu.atualizar.auto);
  chave($('sw-exp'), eu.atualizar.experimentais);
  $('inp-horas').value = eu.atualizar.horas;
  $('inp-max-fotos').value = eu.maxFotos;
  $('atual-estado').textContent = textoBusca();
  const principal = st.rede.perfil === 'principal';
  $('linha-autostart').classList.toggle('oculto', !principal);
  if (principal) chave($('sw-autostart'), await invoke('autostart', { ligar: null }).catch(() => false));
}

/** Pergunta antes de algo que não dá para desfazer. Devolve true se confirmou. */
function confirmar(titulo, txt, botao) {
  return new Promise((resolve) => {
    const d = $('dlg-confirmar');
    $('confirmar-titulo').textContent = titulo;
    $('confirmar-txt').textContent = txt || '';
    $('confirmar-txt').classList.toggle('oculto', !txt);
    $('confirmar-sim').textContent = botao;
    d.addEventListener('close', () => resolve(d.returnValue === 'sim'), { once: true });
    d.returnValue = '';
    d.showModal();
  });
}

/** Lista de versões publicadas (com as notas), direto do GitHub. Guarda por 10 min. */
async function listarVersoes(forcar = false) {
  if (!forcar && st.versoes && Date.now() - st.versoes.em < 600000) return st.versoes.lista;
  const r = await fetch('https://api.github.com/repos/Fekaziroh/rvc-releases/releases?per_page=100', { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
  const dados = await r.json();
  const lista = dados.filter((x) => !x.draft && /^v\d+\.\d+\.\d+/.test(x.tag_name)).map((x) => ({
    versao: x.tag_name.slice(1), exp: !!x.prerelease, data: x.published_at, notas: typeof x.body === 'string' ? x.body.slice(0, 24000) : '',
  })).sort((a, b) => compararVersao(b.versao, a.versao));
  st.versoes = { em: Date.now(), lista };
  return lista;
}
function compararVersao(a, b) {
  const pa = a.split(/[.-]/).map((x) => parseInt(x, 10) || 0), pb = b.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}
const dataCurta = (iso) => (iso ? new Date(iso).toLocaleDateString(local(), { day: '2-digit', month: '2-digit' }) : '');

/** Notas em texto simples: "## Título" vira subtítulo e "- item" vira item de lista. */
function montarNotas(box, texto) {
  let ul = null;
  for (const bruta of texto.split(/\r?\n/)) {
    const l = bruta.trim();
    if (!l) { ul = null; continue; }
    const tit = /^#{1,6}\s+(.*)$/.exec(l);
    const item = /^[-*•]\s+(.*)$/.exec(l);
    if (tit) { box.append(el('h5', '', tit[1].replace(/\*\*/g, ''))); ul = null; }
    else if (item) { if (!ul) { ul = el('ul'); box.append(ul); } ul.append(el('li', '', item[1].replace(/\*\*/g, ''))); }
    else { box.append(el('p', '', l.replace(/\*\*/g, ''))); ul = null; }
  }
}
function pilula(exp) { return el('span', 'pill ' + (exp ? 'exp' : 'of'), exp ? 'experimental' : 'oficial'); }

/** Sobre: as notas da versão instalada; "Versões" (à esquerda) abre, ao lado, a lista com as outras. */
let notaSobre = null;
function abrirListaNotas(abrir) {
  const caixa = $('notas-sobre'), lista = $('notas-versoes');
  if (!caixa) return;
  abrir ??= !caixa.classList.contains('lista-aberta');
  caixa.classList.toggle('lista-aberta', abrir);
  caixa.querySelector(':scope > .notas-outras')?.setAttribute('aria-expanded', String(abrir));
  som(abrir ? 'abrir' : 'fechar');
  if (abrir && !UI.semMovimento()) {
    // as versões descem de baixo do botão, que fica parado no alto da coluna
    [...lista.children].slice(0, 18).forEach((x, i) => UI.animar(x, [{ opacity: 0, transform: 'translateY(-10px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 40 + i * 20, easing: UI.MOLA, fill: 'backwards' }));
    requestAnimationFrame(() => lista.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }));
  }
}
async function renderNotasSobre() {
  const lista = $('notas-versoes'), texto = $('notas-texto'), cab = $('notas-cab');
  if (!lista) return;
  // o tamanho do botão e do cabeçalho, para o botão ficar parado no alto da coluna (a aba pode ter aberto agora)
  requestAnimationFrame(() => { const c = $('notas-sobre'), o = c?.querySelector(':scope > .notas-outras'); if (o?.offsetWidth) c.style.setProperty('--bot', o.offsetWidth + 'px'); if (cab.offsetHeight) c.style.setProperty('--cab', cab.offsetHeight + 'px'); });
  if (!lista.children.length) { cab.replaceChildren(); texto.replaceChildren(el('p', 'sub', 'Carregando…')); }
  let versoes;
  try { versoes = await listarVersoes(); } catch (e) { texto.replaceChildren(el('p', 'sub', 'Não foi possível carregar.')); registrar('aviso', 'notas no Sobre: ' + e); return; }
  if (!versoes.length) { texto.replaceChildren(el('p', 'sub', 'Nenhuma versão.')); return; }
  if (!notaSobre || !versoes.some((v) => v.versao === notaSobre)) notaSobre = versoes.some((v) => v.versao === st.versao) ? st.versao : versoes[0].versao;
  const chave = versoes.map((v) => v.versao + v.exp).join() + notaSobre;
  if (lista._chave === chave) return;
  const primeira = !lista._chave; lista._chave = chave;
  let grupo = '';
  lista.replaceChildren();
  for (const v of versoes) {
    const g = v.versao.split('.').slice(0, 2).join('.');
    if (g !== grupo) { grupo = g; lista.append(el('span', 'notas-grupo', g)); }
    const b = el('button', 'nota-ver' + (v.versao === notaSobre ? ' sel' : '')); b.type = 'button';
    b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(v.versao === notaSobre));
    b.append(el('b', '', v.versao), el('span', 'sub', dataCurta(v.data)));
    if (v.versao === st.versao) b.append(el('span', 'notas-atual', 'atual'));
    b.onclick = () => { if (notaSobre === v.versao) return; notaSobre = v.versao; som('aba'); renderNotasSobre(); };
    lista.append(b);
  }
  const v = versoes.find((x) => x.versao === notaSobre);
  const tit = el('div', 'notas-tit');
  const h = el('h4'); h.append(`RVC! ${v.versao}`, pilula(v.exp));
  tit.append(h);
  if (v.data) tit.append(el('span', 'sub notas-data', new Date(v.data).toLocaleDateString(local(), { day: '2-digit', month: 'long', year: 'numeric' })));
  // o botão fica no alto da coluna das versões (não muda de lugar ao abrir e fechar a lista); feito uma vez só
  const caixa = $('notas-sobre');
  let outras = caixa.querySelector(':scope > .notas-outras');
  if (!outras) {
    outras = el('button', 'notas-outras'); outras.type = 'button';
    outras.append(icone('lista'), el('span', '', 'Versões'), el('span', 'notas-qtd'));
    outras.onclick = () => abrirListaNotas();
    caixa.append(outras);
  }
  outras.querySelector('.notas-qtd').textContent = String(versoes.length);
  outras.setAttribute('aria-expanded', String(caixa.classList.contains('lista-aberta')));
  cab.replaceChildren(tit);
  const medir = () => { if (outras.offsetWidth) caixa.style.setProperty('--bot', outras.offsetWidth + 'px'); if (cab.offsetHeight) caixa.style.setProperty('--cab', cab.offsetHeight + 'px'); };
  medir(); requestAnimationFrame(medir); // (com a aba escondida não tem tamanho: mede de novo quando aparecer)
  texto.replaceChildren();
  montarNotas(texto, v.notas?.trim() || 'Melhorias e correções.');
  texto.scrollTop = 0;
  if (!primeira && !UI.semMovimento()) {
    UI.animar(tit, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: UI.SUAVE });
    [...texto.children].slice(0, 10).forEach((x, i) => UI.animar(x, [{ opacity: 0, transform: 'translateY(8px)', filter: 'blur(2px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 300, delay: i * 28, easing: UI.SUAVE, fill: 'backwards' }));
  }
}

async function abrirNotas() {
  const box = $('notas-lista');
  box.replaceChildren(el('p', 'sub', 'Carregando…'));
  $('dlg-notas').showModal();
  try {
    const lista = await listarVersoes();
    box.replaceChildren();
    for (const v of lista.slice(0, 15)) {
      const h = el('h4'); h.append(`RVC! ${v.versao}`, pilula(v.exp));
      box.append(h);
      montarNotas(box, v.notas || 'Melhorias e correções.');
    }
  } catch (e) { box.replaceChildren(el('p', 'sub', 'Não foi possível carregar.')); registrar('aviso', 'notas de versão: ' + e); }
}

async function abrirVersoes() {
  const box = $('versoes-lista');
  box.replaceChildren(el('p', 'sub', 'Carregando…'));
  $('dlg-versoes').showModal();
  try {
    // só da 1.2.3 para cima: as de antes usam a chave antiga de assinatura (depois não atualizam sozinhas)
    const lista = (await listarVersoes()).filter((v) => compararVersao(v.versao, '1.2.3') >= 0);
    box.replaceChildren();
    for (const v of lista) {
      const atual = v.versao === st.versao;
      const linha = el('div', 'versao-linha' + (atual ? ' atual' : ''));
      const risco = compararVersao(v.versao, '1.2.3') < 0 ? 'Não atualiza sozinha depois (chave antiga) e apaga mensagens antigas'
        : compararVersao(v.versao, '1.2.6') < 0 ? 'Guarda só as últimas 500 mensagens de cada conversa' : '';
      linha.append(el('b', '', v.versao), el('span', 'sub', dataCurta(v.data) + (atual ? ' · atual' : '')), pilula(v.exp));
      if (risco && !atual) { const a = el('span', 'versao-risco', '!'); a.dataset.dica = risco; linha.append(a); }
      if (!atual) {
        const b = el('button', 'btn pequeno', 'Instalar'); b.type = 'button';
        b.onclick = async () => {
          if (!(await confirmar(`Instalar a versão ${v.versao}?`, risco ? `${risco}. O app reinicia e o seu perfil continua.` : 'O app reinicia. Seu perfil continua.', 'Instalar'))) return;
          fecharAnimado($('dlg-versoes'));
          instalarVersao(v.versao);
        };
        linha.append(b);
      }
      box.append(linha);
    }
  } catch (e) { box.replaceChildren(el('p', 'sub', 'Não foi possível carregar.')); registrar('aviso', 'lista de versões: ' + e); }
}

/** Melhorias publicadas na mesma versão: faz o Reparar na hora (baixa a compilação nova da versão instalada). */
function reinstalarMelhorias() {
  if (st.reparando) return;
  st.reparando = true;
  if (st.sala) aviso('Atualizando: você sai da sala por alguns segundos.');
  instalarVersao(st.versao).finally(() => { st.reparando = false; });
}
async function instalarVersao(versao) {
  aviso(`Baixando a versão ${versao}…`);
  try { await invoke('instalar_atualizacao', { versao }); }
  catch (e) { aviso('Não foi possível instalar a atualização.', true); registrar('erro', `instalar ${versao}: ${e}`); }
}

/** Pop-up de novidades, uma vez depois de atualizar. Pulou versões? Mostra todas as que ficaram no meio,
 *  da mais nova para a mais antiga, cada uma com o que mudou (Novidades, Correções...). */
async function mostrarNovidades(manual = false) {
  const versao = st.versao, desde = eu.ultimaVersao;
  if (!manual) { eu.ultimaVersao = versao; salvarEmBreve(); }
  try {
    const lista = await listarVersoes();
    // as versões depois da que você tinha, até a atual (sem a anterior conhecida, ou voltando para uma antiga: só a atual)
    const puladas = desde && compararVersao(desde, versao) < 0
      ? lista.filter((v) => compararVersao(v.versao, desde) > 0 && compararVersao(v.versao, versao) <= 0)
      : lista.filter((v) => v.versao === versao);
    const comNotas = puladas.filter((v) => v.notas?.trim()).slice(0, 20);
    if (!comNotas.length) return;
    $('novidades-icone').src = `img/rvc-${iconeAtual()}-128.png`;
    $('novidades-titulo').textContent = comNotas.length > 1 ? `Novidades desde a ${desde}` : `Novidades da ${versao}`;
    const box = $('novidades-lista');
    box.replaceChildren();
    for (const v of comNotas) {
      const bloco = el('section', 'novidades-versao');
      if (comNotas.length > 1) { const h = el('h4'); h.append(`RVC! ${v.versao}`, pilula(v.exp)); bloco.append(h); }
      // "Inclui tudo da x.y.z" não acrescenta nada aqui: as versões de antes já aparecem logo abaixo
      montarNotas(bloco, v.notas.split(/\r?\n/).filter((l) => !/^inclui tudo d/i.test(l.trim())).join('\n'));
      box.append(bloco);
    }
    $('dlg-novidades').showModal();
  } catch (e) { registrar('aviso', 'novidades: ' + e); }
}

async function copiarRelatorio() {
  const pares = [...st.pares.values()].map((p) => `${p.nome}: ${p.pc.connectionState}${p.stats?.ms != null ? ` ${p.stats.ms} ms ${p.stats.rota} ${p.stats.caminho || ''}` : ''}${p.vozParada ? ' (voz parada)' : ''}`);
  const extra = [
    `status: ${statusAtual()} · sala: ${st.sala ? (st.privada ? 'chamada privada' : st.salaNome) : 'nenhuma'}`,
    `microfone: ${st.mic ? (st.mudo ? 'silenciado' : 'ligado') : 'fechado'}${st.avisoMic ? ' (sem som)' : ''} · online: ${st.presenca.size}`,
    `live: ${st.nativo?.compartilhando ? 'placa de vídeo' : st.tela ? 'navegador' : 'não'}`,
    ...pares,
  ].join('\n');
  try {
    const txt = await invoke('relatorio', { extra });
    await navigator.clipboard.writeText(txt);
    aviso('Relatório copiado.', 'ok');
  } catch (e) { aviso('Não foi possível copiar.', true); registrar('erro', 'copiar relatório: ' + e); }
}
const relatarProblema = () => invoke('abrir_link', { url: REPO + '/issues/new/choose' }).catch(() => {});

/** O app fechou sozinho da última vez? Oferece copiar o relatório e relatar. */
async function verRelatorioPendente() {
  const p = await invoke('relatorio_pendente').catch(() => null);
  if (!p?.travou) return; // sessão que só "não fechou direito" (PC desligado, por exemplo) fica só no registro
  const d = $('dlg-travou');
  d.returnValue = '';
  d.addEventListener('close', () => {
    if (d.returnValue === 'copiar') copiarRelatorio();
    if (d.returnValue === 'relatar') { copiarRelatorio(); relatarProblema(); }
  }, { once: true });
  d.showModal();
}

function ligarConfig() {
  for (const b of document.querySelectorAll('#dlg-config .config-aba')) b.onclick = () => mostrarSecao(b.dataset.sec);
  $('btn-config-fechar').onclick = fecharConfig;
  // só o Esc da própria janela: o "cancelar" do seletor de foto também chega aqui (sobe do campo de arquivo) e não pode fechar
  $('dlg-config').addEventListener('click', (e) => { if (e.target === $('dlg-config') && e.target.classList.contains('janela')) fecharConfig(); });
  $('dlg-config').addEventListener('cancel', (e) => { e.preventDefault(); if (e.target === $('dlg-config')) fecharConfig(); });

  // perfil
  $('inp-tag').addEventListener('input', () => { $('inp-tag').value = normalizarTag($('inp-tag').value); $('tag-erro').textContent = $('inp-tag').value ? problemaTag($('inp-tag').value) : ''; });
  const salvarTag = async () => {
    const erro = await definirTag($('inp-tag').value);
    $('tag-erro').textContent = erro;
    if (!erro) { renderPrevia(); render(); }
  };
  $('btn-tag').onclick = salvarTag;
  $('inp-tag').addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarTag(); });
  const salvarNome = () => {
    const n = $('inp-nome').value.trim().slice(0, 32);
    if (!n || n === nomeSalvo) return;
    eu.nome = nomeSalvo = n; renderPrevia(); salvarEmBreve(); anunciar(); render();
  };
  let nomeSalvo = eu.nome;
  $('inp-nome').addEventListener('focus', () => { nomeSalvo = eu.nome; });
  $('inp-nome').addEventListener('input', () => { eu.nome = $('inp-nome').value.trim().slice(0, 32) || eu.nome; renderPrevia(); });
  $('inp-nome').addEventListener('change', salvarNome);
  $('inp-nome').addEventListener('keydown', (e) => { if (e.key === 'Enter') salvarNome(); });
  $('inp-bio').addEventListener('input', () => {
    eu.bio = $('inp-bio').value.slice(0, 80);
    $('bio-cont').textContent = `${eu.bio.length}/80`;
    renderPrevia();
  });
  $('inp-bio').addEventListener('change', () => { eu.bio = $('inp-bio').value.trim().slice(0, 80); salvarEmBreve(); anunciar(); render(); });
  $('btn-bio-emoji').replaceChildren(icone('emoji'));
  $('btn-bio-emoji').onclick = () => abrirEmojis($('btn-bio-emoji'), $('inp-bio'));
  $('inp-pronomes').addEventListener('change', () => { eu.pronomes = $('inp-pronomes').value.trim().slice(0, 24); mudouExtras(); });
  let sobreT = 0;
  $('inp-sobre').addEventListener('input', () => {
    eu.sobre = $('inp-sobre').value.slice(0, 190);
    $('sobre-cont').textContent = `${eu.sobre.length}/190`;
    renderPrevia();
    clearTimeout(sobreT); sobreT = setTimeout(() => { eu.sobre = eu.sobre.trim(); salvarEmBreve(); anunciar(); }, 1200); // o emoji não manda "change" no campo grande
  });
  $('btn-sobre-emoji').replaceChildren(icone('emoji'));
  $('btn-sobre-emoji').onclick = () => abrirEmojis($('btn-sobre-emoji'), $('inp-sobre'));
  $('btn-foto').onclick = () => $('inp-foto').click();
  $('inp-foto').onchange = () => { escolherFoto($('inp-foto').files[0]); $('inp-foto').value = ''; };
  $('btn-banner').onclick = () => $('inp-banner').click();
  $('btn-banner-tirar').onclick = () => { eu.banner = null; eu.bannerId = null; mudouExtras(); };
  $('sw-placa').onclick = () => { eu.placa = !eu.placa; chave($('sw-placa'), eu.placa); mudouExtras(); renderExtrasPerfil(); };
  $('btn-placa-img').onclick = () => $('inp-placa').click();
  $('btn-placa-tirar').onclick = () => { eu.placaImg = null; eu.placaImgId = null; mudouExtras(); renderExtrasPerfil(); };
  $('inp-placa').onchange = async () => { await escolherBanner($('inp-placa').files[0], 'placaImg'); $('inp-placa').value = ''; renderExtrasPerfil(); };
  $('inp-banner').onchange = () => { escolherBanner($('inp-banner').files[0]); $('inp-banner').value = ''; };
  $('sel-fonte-nome').onchange = () => { eu.fonteNome = fonteValida($('sel-fonte-nome').value); mudouExtras(); };
  $('btn-foto-tirar').onclick = tirarFoto;

  // voz
  $('sel-mic').onchange = () => { eu.mic = $('sel-mic').value; salvarEmBreve(); trocarMic(); };
  $('sel-cam').onchange = async () => {
    eu.camera = $('sel-cam').value; salvarEmBreve();
    if (st.cam) { desligarCamera(); await alternarCamera(); } // troca na hora, sem sair da sala
  };
  $('sel-saida').onchange = () => { eu.saida = $('sel-saida').value; salvarEmBreve(); aplicarSaida(); };
  $('rng-mic-vol').oninput = () => {
    eu.micVol = +$('rng-mic-vol').value; $('mic-vol-val').textContent = eu.micVol + '%';
    if (st.micGraph) st.micGraph.ganho.gain.value = eu.micVol / 100;
    salvarEmBreve();
  };
  $('rng-sens').oninput = () => { eu.sens = +$('rng-sens').value; $('sens-val').textContent = eu.sens + ' dB'; salvarEmBreve(); };
  $('chk-ruido').onchange = () => { eu.ruido = $('chk-ruido').checked; salvarEmBreve(); trocarMic(); };
  // sobreposição de quem está na chamada (jogando pela live em tela cheia)
  const sobrepor = () => { const o = eu.sobrepor || {}; chave($('cfg-sw-sobrepor'), o.ligado !== false); for (const b of $('seg-sobrepor').children) b.classList.toggle('sel', (o.pos || 'se') === b.dataset.pos); atualizarSobrepor(); };
  $('cfg-sw-sobrepor').onclick = () => { eu.sobrepor = { ...eu.sobrepor, ligado: eu.sobrepor?.ligado === false }; salvarEmBreve(); sobrepor(); };
  for (const b of $('seg-sobrepor').children) b.onclick = () => { eu.sobrepor = { ...eu.sobrepor, pos: b.dataset.pos }; salvarEmBreve(); sobrepor(); };
  sobrepor();
  $('chk-eco').onchange = () => { eu.eco = $('chk-eco').checked; salvarEmBreve(); trocarMic(); };
  $('btn-ouvir-mic').onclick = () => alternarOuvirMic($('btn-ouvir-mic'));

  // aparência
  $('chk-calmo').onchange = () => { eu.calmo = $('chk-calmo').checked; aplicarAparencia(); salvarEmBreve(); };
  $('cfg-sw-mexe').onclick = () => { const k = fundoDaVez(); eu.parados = fundoParado(k) ? eu.parados.filter((x) => x !== k) : [...eu.parados, k]; aplicarAparencia(); salvarEmBreve(); };
  for (const b of $('seg-ceu').children) b.onclick = () => { escolherFundo(b.dataset.ceu); aplicarAparencia(); salvarEmBreve(); };
  $('cfg-sw-bolhas').onclick = () => { eu.bolhas = eu.bolhas === false; aplicarAparencia(); salvarEmBreve(); };
  $('cfg-sw-hora').onclick = () => { trocarHoraDia(); aplicarAparencia(); salvarEmBreve(); };
  $('cfg-sw-grad').onclick = () => { eu.fundoGrad = eu.fundoGrad !== true; aplicarAparencia(); salvarEmBreve(); };
  ligarEditorPers();
  for (const b of $('seg-msgs').children) b.onclick = () => { eu.estiloMsg = b.dataset.msgs; aplicarAparencia(); salvarEmBreve(); renderGradeBolhas(); };
  if (!$('seg-rastro').childElementCount) for (const [k, nome] of RASTROS) { const b = el('button', 'segmento', nome); b.type = 'button'; b.dataset.rastro = k; $('seg-rastro').append(b); }
  // cor do rastro: as prontas e a sua
  if (!$('cores-rastro').childElementCount) {
    for (const [c, nome] of [['auto', 'Automático (segue o tema)'], ['#78c8ff', 'Azul'], ['#7fe8b0', 'Verde-água'], ['#b8f06a', 'Folha'], ['#ffd76a', 'Sol'], ['#ff9ad0', 'Rosa'], ['#c4a8ff', 'Lilás'], ['#ffffff', 'Branco']]) {
      const b = el('button', 'cor-rastro'); b.type = 'button'; b.dataset.cor = c; b.style.setProperty('--c', c); b.dataset.dica = nome; b.setAttribute('aria-label', nome);
      b.onclick = () => { eu.corRastro = c; aplicarAparencia(); salvarEmBreve(); };
      $('cores-rastro').append(b);
    }
    const livre = el('input'); livre.type = 'color'; livre.className = 'cor-livre'; livre.setAttribute('aria-label', 'Outra cor'); livre.dataset.dica = 'Outra cor';
    ligarCor(livre, (c, fim) => { eu.corRastro = c; if (fim) { aplicarAparencia(); salvarEmBreve(); } else LuzMouse.cor(c); });
    $('cores-rastro').append(livre);
  }
  for (const b of $('seg-rastro').children) {
    b.onclick = () => { eu.rastro = b.dataset.rastro; eu.luzMouse = true; aplicarAparencia(); salvarEmBreve(); if (b.dataset.rastro !== rastroPrevia?.tipo) previaRastro(b.dataset.rastro); };
    b.onpointerenter = () => { if (b.dataset.rastro !== rastroPrevia?.tipo) previaRastro(b.dataset.rastro); }; // a mesma opção de novo não recomeça
  }
  // os botões nascem depois da primeira aplicarAparencia: marca o escolhido aqui também
  for (const b of $('seg-rastro').children) b.classList.toggle('sel', b.dataset.rastro === (eu.luzMouse === false ? 'nenhum' : eu.rastro || 'luz'));
  for (const b of $('cores-rastro').children) b.classList.toggle('sel', b.dataset.cor === (eu.corRastro || 'auto'));

  for (const seg of ['seg-botoes']) for (const b of $(seg).children) b.onclick = () => { eu.botoes = b.dataset.botoes; aplicarAparencia(); salvarEmBreve(); };

  // rede
  $('inp-amigos').onchange = () => {
    eu.amigos = $('inp-amigos').value.split(/[\s,;]+/).filter((x) => /^26\.\d+\.\d+\.\d+$/.test(x));
    salvarEmBreve();
    definirAmigos();
  };
  const salvarGrupo = (c) => { mudarCodigoGrupo(c); $('inp-grupo').value = eu.codigoGrupo || ''; $('btn-copiar-grupo').disabled = !eu.codigoGrupo; };
  $('inp-grupo').onchange = () => salvarGrupo($('inp-grupo').value);
  $('btn-gerar-grupo').onclick = () => salvarGrupo(gerarCodigoGrupo());
  $('btn-copiar-grupo').onclick = () => { if (eu.codigoGrupo) navigator.clipboard.writeText(eu.codigoGrupo).then(() => UI.dicaRapida($('btn-copiar-grupo'), 'Copiado')); };
  $('inp-codigos').onchange = () => {
    eu.codigos = [...new Set($('inp-codigos').value.split(/[\s,;]+/).filter((x) => lerCodigo(x)))].slice(0, 32);
    $('inp-codigos').value = eu.codigos.join('\n');
    salvarEmBreve();
    definirAmigos();
  };
  $('btn-ver-codigo').onclick = () => { codigoVisivel = !codigoVisivel; mostrarMeuCodigo(); };
  $('btn-copiar-codigo').onclick = () => {
    const c = meuCodigo();
    if (c) navigator.clipboard.writeText(c).then(() => aviso('Código copiado.', 'ok'), () => {});
  };

  // sons do app
  $('chk-sons').onchange = () => { eu.sons = $('chk-sons').checked; salvarEmBreve(); if (eu.sons) som('chegou'); };
  $('rng-sons').oninput = () => { eu.volSons = +$('rng-sons').value; $('sons-val').textContent = eu.volSons + '%'; salvarEmBreve(); };
  $('rng-sons').onchange = () => som('chegou');
  $('lista-sons').replaceChildren(...GRUPOS_SOM.map(([k, nome, sons]) => {
    const sw = el('button', 'sw');
    sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', nome);
    chave(sw, !eu.sonsDesligados.includes(k));
    sw.onclick = () => {
      const ligar = eu.sonsDesligados.includes(k);
      eu.sonsDesligados = ligar ? eu.sonsDesligados.filter((x) => x !== k) : [...eu.sonsDesligados, k];
      chave(sw, ligar);
      salvarEmBreve();
      if (ligar) som(sons[0]); // prévia
    };
    const linha = el('div', 'opcao-linha');
    // clicar no nome toca os sons do grupo (mesmo desligado), para saber qual é qual
    const ouvir = el('button', 'ouvir-som', nome); ouvir.type = 'button'; ouvir.dataset.dica = 'Ouvir';
    ouvir.onclick = () => sons.forEach((s, i) => setTimeout(() => UI.tocar(s, (eu.volSons || 60) / 100), i * 650));
    // pacote só deste grupo (ou o geral)
    const sel = el('select', 'sel-pacote'); sel.setAttribute('aria-label', 'Pacote de ' + nome);
    sel.append(new Option('Do pacote', ''), ...PACOTES_SOM.map(([pk, rot]) => new Option(rot, pk)));
    sel.value = eu.sonsManual?.[k] || '';
    sel.onchange = () => { (eu.sonsManual ||= {})[k] = sel.value || undefined; if (!sel.value) delete eu.sonsManual[k]; aplicarPacoteSom(); salvarEmBreve(); ouvir.click(); };
    if (['digitar', 'bolha'].includes(k)) sel.classList.add('oculto'); // (esses têm escolha própria)
    linha.append(ouvir, sel, sw);
    return linha;
  }));
  // pacote de sons: escolher já toca uma mensagem e um "entrou"
  for (const [pk, rot] of PACOTES_SOM) {
    const b = el('button', 'segmento', rot); b.type = 'button'; b.dataset.pacote = pk;
    b.onclick = () => {
      eu.pacoteSom = pk; aplicarPacoteSom(); salvarEmBreve();
      for (const x of $('seg-pacote').children) x.classList.toggle('sel', x.dataset.pacote === pk);
      UI.tocar('msg', (eu.volSons || 60) / 100); setTimeout(() => UI.tocar('chegou', (eu.volSons || 60) / 100), 500);
    };
    $('seg-pacote').append(b);
  }
  for (const x of $('seg-pacote').children) x.classList.toggle('sel', x.dataset.pacote === (eu.pacoteSom || 'aero'));
  // som de digitar: escolher já toca uma amostra (três teclas)
  for (const b of $('seg-tecla').children) b.onclick = () => {
    eu.somTecla = b.dataset.tecla; UI.definirTecla(eu.somTecla); salvarEmBreve(); renderSegTecla();
    for (let i = 0; i < 3; i++) setTimeout(() => som('tecla'), i * 110);
  };
  renderSegTecla();
  $('inp-max-fotos').onchange = () => {
    const n = Math.round(+$('inp-max-fotos').value);
    eu.maxFotos = n === 0 ? 0 : Math.min(500, Math.max(10, n || 30)); // 0 = sem limite
    $('inp-max-fotos').value = eu.maxFotos;
    salvarEmBreve();
    invoke('fotos_limite', { max: eu.maxFotos }).catch(() => {});
  };

  // aplicativo
  $('sw-live-auto').onclick = () => { eu.liveAuto = eu.liveAuto !== true; chave($('sw-live-auto'), eu.liveAuto); salvarEmBreve(); atualizarMidia(); };
  $('sw-leitura').onclick = () => { eu.confirmaLeitura = eu.confirmaLeitura === false; chave($('sw-leitura'), eu.confirmaLeitura); salvarEmBreve(); renderConversas(); };
  $('sw-previas').onclick = () => { eu.previaLinks = eu.previaLinks === false; chave($('sw-previas'), eu.previaLinks); salvarEmBreve(); renderConversas(); };
  $('inp-giphy').onchange = () => {
    const v = $('inp-giphy').value.trim();
    if (v && !chaveGiphyValida(v)) { aviso('Chave inválida.', true); $('inp-giphy').value = chaveGiphy(); return; }
    eu.giphy = v || null; salvarEmBreve(); aviso(v ? 'Chave do GIPHY salva.' : 'Chave do GIPHY removida.');
  };
  $('sw-avisos').onclick = () => { eu.avisarMsgs = eu.avisarMsgs === false; chave($('sw-avisos'), eu.avisarMsgs); salvarEmBreve(); atualizarAvisos(true); };
  $('sel-conexao').onchange = (e) => { eu.conexao = e.target.value; aplicarConexao(); };
  for (const b of $('seg-rede-virtual').children) b.onclick = () => usarRede(b.dataset.rede === 'tailscale' ? 'tailscale' : 'radmin');
  $('sw-atv').onclick = () => { eu.mostrarAtv = eu.mostrarAtv === false; chave($('sw-atv'), eu.mostrarAtv !== false); salvarEmBreve(); lerAtividade(); anunciar(); render(); };

  for (const id of ['sel-idioma', 'bv-idioma']) montarIdioma($(id));
  $('sw-atalhos-num').onclick = () => { eu.atalhosNum = eu.atalhosNum === false; chave($('sw-atalhos-num'), eu.atalhosNum); salvarEmBreve(); };
  $('sw-bandeja').onclick = () => {
    eu.fecharBandeja = !(eu.fecharBandeja !== false);
    chave($('sw-bandeja'), eu.fecharBandeja);
    invoke('definir_fechar', { bandeja: eu.fecharBandeja }).catch(() => {});
    salvarEmBreve();
  };
  $('sw-autostart').onclick = async () => {
    const ligar = !$('sw-autostart').classList.contains('on');
    try { chave($('sw-autostart'), await invoke('autostart', { ligar })); }
    catch (e) { aviso('Não foi possível mudar essa opção.', true); registrar('erro', 'abrir com o Windows: ' + e); }
  };
  $('sw-auto').onclick = () => { eu.atualizar.auto = !eu.atualizar.auto; chave($('sw-auto'), eu.atualizar.auto); salvarEmBreve(); };
  $('sw-exp').onclick = () => {
    eu.atualizar.experimentais = !eu.atualizar.experimentais;
    chave($('sw-exp'), eu.atualizar.experimentais);
    salvarEmBreve();
    verificarAtualizacao();
  };
  $('btn-expandir-atual').onclick = () => {
    const aberto = $('btn-expandir-atual').getAttribute('aria-expanded') !== 'true';
    $('btn-expandir-atual').setAttribute('aria-expanded', String(aberto));
    const l = $('linha-intervalo');
    l.classList.toggle('oculto', !aberto);
    if (aberto) UI.animar(l, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: UI.SUAVE });
  };
  $('inp-horas').onchange = () => {
    eu.atualizar.horas = Math.min(72, Math.max(1, Math.round(+$('inp-horas').value) || 6));
    $('inp-horas').value = eu.atualizar.horas;
    salvarEmBreve();
  };
  $('btn-verificar').onclick = async () => {
    $('atual-estado').textContent = 'Procurando…';
    const r = await verificarAtualizacao(true);
    $('atual-estado').textContent = r === null ? 'Sem conexão com o GitHub.' : textoBusca();
  };
  $('btn-notas').onclick = abrirNotas;
  $('btn-versoes').onclick = abrirVersoes;
  $('btn-copiar-rel').onclick = copiarRelatorio;
  $('btn-logs').onclick = () => invoke('abrir_logs').catch(() => {});
  $('btn-relatar').onclick = relatarProblema;
  $('btn-reparar').onclick = async () => {
    if (await confirmar('Reparar o RVC!?', `Reinstala a versão ${st.versao}. O perfil é mantido.`, 'Reparar')) instalarVersao(st.versao);
  };
  $('btn-apagar').onclick = async () => {
    if (!(await confirmar('Apagar seus dados?', 'Nome, foto e configurações. O app reinicia na configuração inicial.', 'Apagar'))) return;
    if (st.sala) sairSala();
    invoke('apagar_dados').catch((e) => (aviso('Não foi possível apagar.', true), registrar('erro', 'apagar: ' + e)));
  };
  $('btn-desinstalar').onclick = async () => {
    if (!(await confirmar('Desinstalar o RVC!?', '', 'Desinstalar'))) return;
    if (st.sala) sairSala();
    invoke('desinstalar').catch((e) => { aviso('Não foi possível concluir.', true); registrar('erro', String(e)); });
  };

  // sobre
  $('btn-github').onclick = () => invoke('abrir_link', { url: REPO }).catch(() => {});
  $('btn-relatar2').onclick = relatarProblema;
  $('btn-licencas').onclick = () => invoke('abrir_link', { url: REPO + '/blob/main/THIRD-PARTY-NOTICES.md' }).catch(() => {});
}

/** Clique na sua foto: escolher o status. */
function menuStatus(ancora = $('btn-perfil')) {
  // vindo do seu cartão de perfil, o menu fica no lugar dele (o cartão fecha)
  const doCartao = $('cartao-perfil').contains(ancora);
  if (doCartao) { const r = ancora.getBoundingClientRect(); fecharCartaoPerfil(); ancora = null; menuStatus.pos = { x: r.left, y: r.bottom + 6 }; }
  else fecharCartaoPerfil();
  const onde = ancora ? { ancora } : menuStatus.pos;
  const hora = (t) => new Date(t).toLocaleTimeString(eu.idioma === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' });
  // Ausente, Ocupado e Invisível: por quanto tempo (depois volta para Disponível)
  const porTempo = (k) => {
    const amanha = amanha9() - 3600e3; // amanhã às 8 h (de madrugada, o 8 h de hoje)
    UI.abrirMenu(onde, [{ rotulo: STATUS[k] }, ...[['30 minutos', 30 * 60e3], ['1 hora', 60 * 60e3], ['8 horas', 8 * 60 * 60e3]].map(([t, ms]) => ({ texto: t, acao: () => definirStatus(k, Date.now() + ms) })),
      { texto: 'Até amanhã', acao: () => definirStatus(k, amanha) }, { texto: 'Até eu mudar', acao: () => definirStatus(k) }]);
  };
  const itens = Object.entries(STATUS).map(([k, nome]) => ({
    texto: nome, icone: el('span', 'marca-st s-' + k), marcado: eu.status === k,
    dica: eu.status === k && eu.statusAte > Date.now() ? 'Até ' + hora(eu.statusAte) : k === 'ocup' ? 'Sem notificações' : undefined,
    acao: () => (k === 'disp' ? definirStatus(k) : porTempo(k)),
  }));
  const personalizado = { texto: 'Status personalizado', icone: icone('lapis'), acao: async () => {
    const v = await dialogoSimples('Status personalizado', (corpo) => { const i = el('input'); i.maxLength = 80; i.value = eu.bio || ''; i.placeholder = 'Ex.: 🎮 jogando até tarde'; corpo.append(i); return () => i.value.trim(); }, 'Salvar');
    if (v === null) return;
    eu.bio = v; salvarEmBreve(); anunciar(); render(); if (typeof renderPrevia === 'function') renderPrevia();
  } };
  UI.abrirMenu(ancora ? { ancora } : menuStatus.pos, [...itens, '-', personalizado, { texto: 'Editar perfil', icone: icone('pessoa'), acao: () => abrirConfig('perfil') }]);
}

/** Editar o grupo: nome e foto (valem para todo mundo). */
function abrirGrupo(criar = false) {
  if (!criar && !pode('servidor')) return;
  const d = $('dlg-grupo');
  const g = criar ? { nome: '', foto: null, fotoId: null } : grupoAtual();
  d._criar = criar; d._rede = 'radmin'; d._srv = st.srv;
  d.querySelector('h2').textContent = criar ? 'Criar servidor' : 'Servidor';
  $('btn-grupo-ok').textContent = criar ? 'Criar' : 'Salvar';
  $('grupo-rede').classList.toggle('oculto', !criar);
  if (criar) montarRedes($('seg-rede'), d._rede, (r) => { d._rede = r; });
  d._foto = g.foto;
  d._fotoId = d._foto ? g.fotoId : null;
  $('inp-srv-nome').value = g.nome;
  const previa = () => { preencherFotoGrupo($('grupo-previa'), $('inp-srv-nome').value.trim() || (d._criar ? ' ' : GRUPO_PADRAO), d._foto); $('btn-grupo-tirar').classList.toggle('oculto', !d._foto); };
  const okNome = () => { $('btn-grupo-ok').disabled = !$('inp-srv-nome').value.trim(); }; // só com nome
  $('inp-srv-nome').oninput = () => { previa(); okNome(); };
  okNome();
  // sem nome, Criar/Salvar não fecha a janela: aponta o campo
  $('btn-grupo-ok').onclick = (e) => { if (!$('inp-srv-nome').value.trim()) { e.preventDefault(); $('inp-srv-nome').focus(); UI.animar?.($('inp-srv-nome'), [{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 200 }); } };
  $('btn-grupo-foto').onclick = () => $('inp-grupo-foto').click();
  $('inp-grupo-foto').onchange = async () => {
    const r = await processarImagem($('inp-grupo-foto').files[0], '#1b8be0', '');
    $('inp-grupo-foto').value = '';
    if (r) { d._foto = r.foto; d._fotoId = r.fotoId; previa(); }
  };
  $('btn-grupo-tirar').onclick = () => { d._foto = null; d._fotoId = null; previa(); };
  previa();
  d.showModal();
  setTimeout(() => $('inp-srv-nome').select(), 50);
}

function ligarBotoes() {
  // na foto: o cartão do perfil; no nome: só o status
  $('btn-perfil').onclick = (e) => {
    e.stopPropagation();
    if (e.target.closest('.av-wrap')) abrirMeuPerfil($('btn-perfil'));
    else menuStatus();
  };
  $('grupo-nome').onclick = () => abrirCfgServidor();
  $('grupo-foto').onclick = () => abrirCfgServidor();
  for (const id of ['grupo-nome', 'grupo-foto']) $(id).addEventListener('contextmenu', (e) => { e.preventDefault(); menuServidor({ x: e.clientX, y: e.clientY }); });
  $('grupo-foto').title = 'Configurações do servidor';
  ligarColunas();
  ligarBarra();
  ligarFala();
  ligarConversa();
  ligarRelogio();
  ligarPalco();
  $('btn-config').replaceChildren(icone('engrenagem'));
  $('btn-config').onclick = () => abrirConfig(eu.nome ? 'voz' : 'perfil');
  $('btn-nova-sala').replaceChildren(icone('mais'));
  $('btn-grupo').replaceChildren(icone('engrenagem'));
  $('btn-grupo').title = 'Configurações do servidor';
  $('btn-grupo').onclick = () => abrirCfgServidor();
  $('dlg-grupo').addEventListener('close', async () => {
    const d = $('dlg-grupo');
    if (d.returnValue !== 'ok') return;
    const nome = $('inp-srv-nome').value.trim().slice(0, 32);
    if (!nome) return;
    const fotoId = d._fotoId || null;
    if (d._criar) { criarServidor(nome, d._rede, d._foto || null, fotoId); return; }
    if (st.srv !== d._srv) return; // trocou de servidor com a janela aberta: não grava no servidor errado
    const g = grupoAtual(), antigo = g.nome, extra = srvExtra(st.srv);
    const fotoAntes = g.fotoId || null;
    if (nome === antigo && fotoId === fotoAntes) return;
    // a foto fica no PC antes de publicar (quem receber já pede a imagem); se a publicação falhar, volta tudo
    const volta = extra ? { nome: extra.nome, fotoId: extra.fotoId, foto: extra.foto, fotoTem: extra.fotoTem } : { grupo: eu.grupo, grupoFoto: eu.grupoFoto, tem: st.grupoFotoTem };
    if (extra) { extra.nome = nome; extra.fotoId = fotoId; extra.foto = d._foto || null; extra.fotoTem = fotoId; }
    else {
      eu.grupo = { nome, ts: Math.max(Date.now(), eu.grupo.ts + 1), fotoId };
      eu.grupoFoto = d._foto || null;
      st.grupoFotoTem = fotoId;
    }
    if (!(await publicarServidor((x) => { x.nome = nome; x.fotoId = fotoId; }, [...(nome !== antigo ? [['grupo', antigo, nome]] : []), ...(fotoAntes !== fotoId ? [['foto']] : [])]).catch(() => false))) {
      if (extra) Object.assign(extra, volta);
      else { eu.grupo = volta.grupo; eu.grupoFoto = volta.grupoFoto; st.grupoFotoTem = volta.tem; }
      render();
      return;
    }
    registrar('info', 'grupo editado');
    salvarEmBreve(); anunciar(); render();
  });
  // a barra da live
  $('btn-live-trocar').replaceChildren(icone('trocarTela'));
  $('btn-live-parar').replaceChildren(icone('pararLive'));
  $('btn-live-trocar').onclick = trocarTelaAoVivo;
  $('btn-live-som').onclick = alternarSomAoVivo;
  $('btn-live-parar').onclick = () => pararTela();
  $('btn-live-qual').onclick = () => menuQualidade($('btn-live-qual'));
  $('btn-live-fps').onclick = () => menuFps($('btn-live-fps'));
  $('live-info')._dica = dicaLive;
  // o ping aparece com o mouse em cima das barrinhas
  const ping = $('cv-sinal');
  ping.classList.add('tem-dica');
  ping._dica = dicaPing;
  ligarMenuProprio();
  $('btn-sair').replaceChildren(icone('sair'));
  // clique na versão: procura na hora e responde ali mesmo; com versão nova, o clique instala
  // botão direito na versão: as novidades desta versão (o mesmo pop-up de depois de atualizar)
  $('btn-versao').oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); mostrarNovidades(true); };
  $('btn-versao').onclick = async () => {
    const chip = $('btn-versao');
    if (st.atualizacao) { instalarAtualizacao(); return; }
    if (chip.dataset.procurando) return;
    chip.dataset.procurando = '1';
    $('versao-txt').textContent = 'procurando…';
    const r = await verificarAtualizacao(true);
    delete chip.dataset.procurando;
    if (!st.atualizacao) $('versao-txt').textContent = st.versao;
    UI.dicaRapida(chip, r === null ? 'Sem conexão com o GitHub.' : r ? `Versão ${r} disponível. Clique de novo para atualizar.` : 'Versão mais recente instalada.');
  };
  // só o logo: mouse em cima mostra a versão, clique procura (ou instala), botão direito abre o Sobre
  const logo = $('marca-icone');
  logo.removeAttribute('title'); logo.dataset.dica = `RVC! ${st.versao}|Clique para procurar atualização`;
  pintarVersaoLogo();
  logo.onclick = async () => {
    if (st.atualizacao) { instalarAtualizacao(); return; }
    if (st.buildNovo) { reinstalarMelhorias(); return; } // melhorias na mesma versão: é o Reparar, direto
    if (logo.classList.contains('procurando')) return;
    som('aba');
    UI.animar(logo, [{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 380, easing: UI.SUAVE });
    logo.classList.add('procurando');
    const [r] = await Promise.all([verificarAtualizacao(true), new Promise((ok) => setTimeout(ok, 700))]); // a animação aparece mesmo com resposta rápida
    logo.classList.toggle('procurando', false);
    if (!r && st.buildNovo) balaoLogo(logo, 'Melhorias disponíveis', 'build');
    else balaoLogo(logo, r === null ? 'Sem conexão' : r ? `${r} disponível` : 'Atualizado', r === null ? 'erro' : r ? 'nova' : 'ok');
  };
  logo.onkeydown = (e) => { if (e.key === 'Enter') logo.onclick(); };
  logo.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); abrirConfig('sobre'); };
  ligarConfig();
  ligarBoasVindas();
  $('btn-nova-sala').onclick = () => { $('inp-sala').value = ''; $('dlg-sala').showModal(); };
  $('btn-mic').onclick = () => {
    if (st.surdo) { alternarSurdo(); return; } // falar volta a ouvir
    // fora da chamada só troca o mudo (abrir o microfone aqui deixava ele aberto até entrar e sair de uma sala)
    if (st.mic || !st.sala) { st.mudo = !st.mudo; som(st.mudo ? 'mudo' : 'ligado'); aplicarMudo(); } else ligarMic().then(render);
  };
  $('btn-fone').onclick = () => alternarSurdo();
  $('btn-tela').onclick = () => (transmitindo() ? pararTela() : abrirTransmitir());
  $('btn-sair').onclick = () => sairSala();
  $('btn-sons').replaceChildren(icone('sons'));
  $('btn-sons').onclick = () => abrirSons($('btn-sons'));
  const cvTxt = $('cartao-voz').querySelector('.cv-texto');
  cvTxt.onclick = irParaChamada; // sem dica: o clique já leva para a chamada; o ping fica nas barrinhas

  $('chk-som').onchange = () => {
    st.somPc = $('chk-som').checked;
    if (st.nativo) { ligarSomNativo(); return; } // nativo: sem eco, não precisa do aviso
    $('aviso-som').classList.toggle('oculto', !st.somPc);
    st.previa?.getAudioTracks().forEach((t) => (t.enabled = st.somPc));
  };
  $('btn-trocar-fonte').onclick = async () => {
    if (st.nativo) {
      $('dlg-tela').classList.add('oculto'); // some enquanto o seletor está aberto
      const f = await escolherFonteNativa();
      $('dlg-tela').classList.remove('oculto');
      if (!st.nativo || !st.sala) return; // saiu da sala com o seletor aberto
      if (!f) return;
      st.fonteSel = f; st.soAudio = !!f.soAudio;
      const ok = await iniciarCapturaNativa();
      // trocou por um programa (só o som): sem prévia para ver, começa direto, como ao escolher pela primeira vez
      if (ok && st.soAudio) { st.somPc = true; await ligarSomNativo(); if ($('dlg-tela').open) $('dlg-tela').close(st.sala && st.nativo ? 'ok' : 'cancelar'); return; }
      textoSomNativo(); renderOpcoesTela();
      return;
    }
    const s = await escolherFonte();
    if (s && (!st.sala || !$('dlg-tela').open)) { pararStream(s); return; }
    if (s) mostrarPrevia(s);
  };
  $('previa').requestVideoFrameCallback(contarQuadrosPrevia);
  $('dlg-tela').addEventListener('close', () => {
    const ok = $('dlg-tela').returnValue === 'ok';
    if (st.nativo && !st.nativo.compartilhando) { if (ok) comecarNativo(); else pararNativo(); return; }
    if (ok) comecarTela();
    else { pararStream(st.previa); st.previa = null; $('previa').srcObject = null; }
  });

  $('dlg-sala').addEventListener('close', () => {
    if ($('dlg-sala').returnValue !== 'ok') return;
    criarCanal($('inp-sala').value);
  });

  $('convite-sim').replaceChildren(icone('telefone'));
  $('convite-nao').replaceChildren(icone('telefone'));
  $('dlg-convite').addEventListener('close', () => {
    const c = st.convite;
    st.convite = null;
    invoke('aviso_esconder').catch(() => {});
    clearInterval(st.toque);
    const r = $('dlg-convite').returnValue;
    if (c && r === 'nao-silencioso') registrarChamadaAvulsa(c.de, 'perdida'); // cancelaram ou passou o tempo
    if (c && (r === 'nao' || r === '')) registrarChamadaAvulsa(c.de, 'recusada');
    if (!c || r === 'nao-silencioso') return;
    const aceito = r === 'sim';
    enviarDireto(c.ip, c.porta, { tipo: 'convite-resp', aceito });
    if (aceito) { entrarSala(c.sala, 'Chamada com ' + c.nome, true); st.chamadaCom = c.de; garantirDm(c.de); }
  });
}

/** Troca o dispositivo (ou redução de ruído/eco) sem mexer no que vai para os amigos. */
let trocaMicVez = 0;
async function trocarMic() {
  const g = st.micGraph, vez = ++trocaMicVez;
  if (!g) return;
  let bruto;
  try { bruto = await abrirMicBruto(); } catch { if (vez === trocaMicVez) aviso('Não foi possível abrir o microfone.', true); return; }
  // trocou de novo enquanto este abria: vale o último escolhido (antes o mais lento ganhava e voltava o microfone antigo)
  if (st.micGraph !== g || vez !== trocaMicVez) { bruto.getTracks().forEach((t) => t.stop()); return; } // o microfone fechou enquanto abria o novo
  const src = st.audioCtx.createMediaStreamSource(bruto);
  try { g.src.disconnect(); } catch {}
  src.connect(g.an); src.connect(g.ganho);
  st.micBruto?.getTracks().forEach((t) => t.stop());
  st.micBruto = bruto; g.src = src;
  vigiarEntrada(bruto); // tirou e pôs o fone de novo: o microfone volta sozinho
  st.silencioDesde = null;
}
/** Fundo pelo número do segmento: 0 bolhas, 1 céu, 2 gradiente, 3 pasto, 4 onda (Aparência e menu do fundo). */
// Fundos: Padrão (com bolhas e gradiente opcionais), Céu, Pasto e Onda
/** "Hora do dia" do Céu e do Pasto: desligada, ficam sempre de dia. */
function trocarHoraDia() { eu.horaDia = eu.horaDia === false; if (typeof CeuFundo !== 'undefined') CeuFundo.atualizar(); CenarioFundo.hora(); }
function escolherFundo(v) { eu.ceu = v === '1'; eu.cenario = v === '3' ? 'colina' : v === '4' ? 'onda' : v === '5' ? 'cor' : null; }
const fundoAtual = () => (eu.ceu ? '1' : eu.cenario === 'colina' ? '3' : eu.cenario === 'onda' ? '4' : eu.cenario === 'cor' ? '5' : '0');
/** Fundo "Cor": degradê de uma cor só, com granulado. */
const CORES_FUNDO = [['Noite', '#1a2446'], ['Grafite', '#2a2e36'], ['Oceano', '#0f3a5a'], ['Floresta', '#173a2c'], ['Ameixa', '#3a2050'], ['Vinho', '#4a1c2c'], ['Areia', '#e8dcc6'], ['Névoa', '#c9dcef']];
const corFundo = () => (/^#[0-9a-f]{6}$/i.test(eu.fundoCor || '') ? eu.fundoCor : CORES_FUNDO[0][1]);
function corFundoEscura() { const c = corFundo(), [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b < 140; }
function aplicarFundoCor() {
  const raiz = document.documentElement, on = !eu.ceu && eu.cenario === 'cor';
  raiz.classList.toggle('fundo-cor', on);
  if (on) raiz.style.setProperty('--fundo-cor', corFundo()); else raiz.style.removeProperty('--fundo-cor');
}
function renderFundoCor() {
  const box = $('fundo-cor-cores');
  $('linha-fundo-cor').classList.toggle('oculto', fundoAtual() !== '5');
  if (fundoAtual() !== '5' || corAberta(box)) return;
  box.replaceChildren();
  for (const [nome, c] of CORES_FUNDO) {
    const b = el('button', 'grad-am' + (corFundo() === c ? ' sel' : '')); b.type = 'button';
    b.style.background = 'linear-gradient(180deg, color-mix(in srgb, ' + c + ' 60%, #000), ' + c + ')'; b.dataset.dica = nome; b.setAttribute('aria-label', nome);
    b.onclick = () => { eu.fundoCor = c; aplicarTema(); aplicarFundoCor(); salvarEmBreve(); renderFundoCor(); };
    box.append(b);
  }
  const livre = el('span', 'grad-livre'), inp = el('input'); inp.type = 'color'; inp.value = corFundo(); inp.setAttribute('aria-label', 'Cor');
  ligarCor(inp, (c, fim) => { eu.fundoCor = c; aplicarTema(); aplicarFundoCor(); if (fim) salvarEmBreve(); for (const x of box.querySelectorAll('.grad-am')) x.classList.remove('sel'); });
  livre.append(inp); box.append(livre);
}

/** Prévia de como o chat fica: uma mensagem de um amigo e duas suas, no estilo e na caixa escolhidos. */
function renderPreviaChat() {
  const box = $('previa-chat');
  if (!box) return;
  const msg = (minha, nome, cor, txts) => {
    const ex = minha ? extrasDe({ eu: true }) : { eb: 'vidro' };
    const d = el('div', 'msg' + (minha ? ' minha' : '') + ' bol-' + ex.eb);
    if (ex.eb === 'pers') pintarBolhaPers(d, ex.bp);
    const corpo = el('div', 'corpo'), cab = el('div', 'cab');
    const n = el('b', '', nome); if (minha) pintarNome(n, { eu: true }); else n.style.color = cor;
    cab.append(n, el('span', 'hora', '21:04'));
    corpo.append(cab, ...txts.map((x) => el('p', '', x)));
    d.append(minha ? avatar({ id: eu.id, eu: true, nome: eu.nome, cor: eu.cor }, 'p') : avatar({ id: 'previa', nome, cor }, 'p'), corpo);
    return d;
  };
  box.replaceChildren(msg(false, 'Amigo', '#3aa0e0', ['bora jogar hoje?']), msg(true, eu.nome || 'Você', eu.cor, ['bora!', 'às 21h no Chat 1']));
}

/** Prévia do rastro (Aparência): o rastro passeia num oito dentro da caixinha, uma volta e para. */
let rastroPrevia = null;
function previaRastro(tipo) {
  const cv = $('cv-rastro');
  if (!cv || UI.semMovimento()) return;
  rastroPrevia ||= fazerRastro(cv);
  rastroPrevia.cor(eu.corRastro && eu.corRastro !== 'auto' ? eu.corRastro : corRastroDoTema());
  rastroPrevia.ligar(tipo);
  rastroPrevia.tipo = tipo;
  cancelAnimationFrame(rastroPrevia.raf);
  if (tipo === 'nenhum') return;
  const ini = performance.now(), w = cv.clientWidth, h = cv.clientHeight;
  const passo = (t) => {
    const k = (t - ini) / 1600;
    if (k > 1) return;
    const a = k * Math.PI * 2;
    rastroPrevia.mover(w * (0.5 + 0.4 * Math.sin(a)), h * (0.5 + 0.3 * Math.sin(2 * a)));
    rastroPrevia.raf = requestAnimationFrame(passo);
  };
  rastroPrevia.raf = requestAnimationFrame(passo);
}

/** Nome de usuário no perfil: campo para escolher (uma vez) ou o @ fixo. */
function renderTagPerfil() {
  const m = minhaTag();
  $('tag-editar').classList.toggle('oculto', !!m);
  $('tag-fixa').classList.toggle('oculto', !m);
  if (m) { $('tag-fixa').textContent = '@' + m; $('tag-erro').textContent = ''; }
  else {
    if (!$('inp-tag').value) $('inp-tag').value = normalizarTag(eu.nome);
    if (tagPerdida()) $('tag-erro').textContent = '@' + eu.tag.t + ' já pertence a outro usuário.';
  }
}

/** Rede e caminho em uso, como os servidores guardam: radmin, tailscale, ipv6 ou meuip. */
const minhaRede = () => (['ipv6', 'meuip'].includes(eu.conexao) ? eu.conexao : eu.redeVirtual === 'tailscale' ? 'tailscale' : 'radmin');
/** Passa a usar a rede de um servidor (ou a escolhida em Rede). */
function usarRede(r) {
  if (!REDES_PRONTAS.includes(r) || r === minhaRede()) return;
  if (r === 'ipv6' || r === 'meuip') eu.conexao = r;
  else {
    if (['ipv6', 'meuip'].includes(eu.conexao)) eu.conexao = 'auto';
    if ((eu.redeVirtual || 'radmin') !== r) { eu.redeVirtual = r; invoke('definir_rede_virtual', { tailscale: r === 'tailscale' }).catch(() => {}); }
  }
  $('sel-conexao').value = eu.conexao || 'auto';
  aplicarConexao();
  renderRedeVirtual();
}
/** Caminho mudou: refaz a lista e a voz pelo caminho novo. */
function aplicarConexao() {
  registrar('info', `rede: ${minhaRede()}`);
  st.redeDesde = performance.now(); // o aviso de "ninguém por esta rede" espera os anúncios chegarem
  salvarEmBreve();
  // quem estava na lista pelo outro caminho some, e volta pelo caminho novo no próximo anúncio
  st.presenca.clear(); reconciliar(); render(); anunciar();
  abrirIpPublico();
  const servidores = iceServidores();
  for (const par of st.pares.values()) { try { par.pc.setConfiguration({ ...par.pc.getConfiguration(), iceServers: servidores }); } catch {} }
  for (const par of st.pares.values()) par.pc.restartIce(); // vale na hora: renegocia os caminhos com quem está na sala
}
/** Status da rede escolhida (Radmin ou Tailscale) na tela Rede. */
async function renderRedeVirtual() {
  const ts = eu.redeVirtual === 'tailscale';
  for (const b of $('seg-rede-virtual').children) b.classList.toggle('sel', b.dataset.rede === (ts ? 'tailscale' : 'radmin'));
  $('rede-nome').textContent = ts ? 'Tailscale' : 'Radmin VPN';
  $('rede-ip-rot').textContent = ts ? 'Seu IP Tailscale' : 'Seu IP Radmin';
  $('inp-amigos').closest('.campo').classList.toggle('oculto', ts); // o Tailscale mostra os PCs sozinho
  let txt = st.rede.ip ? 'conectado' : 'não conectado';
  if (ts && !st.rede.ip) {
    const e = await invoke('tailscale_estado').catch(() => null);
    txt = !e?.instalado ? 'não instalado' : e.estado === 'NeedsLogin' || e.estado === 'NoState' ? 'entre na sua conta' : e.estado === 'Stopped' ? 'desligado' : 'não conectado';
  }
  $('rede-status').textContent = txt;
  $('rede-ip').textContent = st.rede.ip || '–';
}

/** Resposta do clique no logo: uma pílula de vidro que sai de trás dele e volta (no lugar da dica de texto). */
function balaoLogo(logo, texto, tipo) {
  const velho = document.querySelector('.balao-logo'); velho?._solta?.(); velho?.remove();
  const b = el('div', 'balao-logo ' + tipo);
  b.append(icone(tipo === 'ok' ? 'check' : tipo === 'nova' || tipo === 'build' ? 'baixar' : 'fechar'), el('span', '', texto));
  document.body.append(b);
  // balãozinho saindo do logo: em cima dele, centrado, com a ponta para baixo (perto da borda, a ponta acompanha o logo)
  const r = logo.getBoundingClientRect(), w = b.offsetWidth, cx = r.left + r.width / 2;
  const x = Math.max(8, Math.min(innerWidth - w - 8, cx - w / 2));
  b.style.left = x + 'px'; b.style.bottom = (innerHeight - r.top + 10) + 'px';
  b.style.setProperty('--ponta', Math.max(14, Math.min(w - 14, cx - x)) + 'px');
  b.style.transformOrigin = `${cx - x}px calc(100% + 8px)`;
  // mouse no logo ou na versão: o balão acende junto com eles
  const pe = logo.closest('.marca-coluna') || logo;
  const acende = () => b.classList.add('aceso'), apaga = () => b.classList.remove('aceso');
  if (pe.matches(':hover')) acende();
  pe.addEventListener('pointerenter', acende); pe.addEventListener('pointerleave', apaga);
  b._solta = () => { pe.removeEventListener('pointerenter', acende); pe.removeEventListener('pointerleave', apaga); };
  som(tipo === 'erro' ? 'fechar' : 'chegou');
  UI.animar(b, [{ opacity: 0, transform: 'translateY(6px) scale(.4)' }, { opacity: 1, transform: 'translateY(-2px) scale(1.04)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 320, easing: UI.SUAVE });
  setTimeout(() => { const a = UI.animar(b, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px) scale(.85)' }], { duration: 200, fill: 'forwards' }); (a?.finished || Promise.resolve()).catch(() => {}).then(() => { b._solta?.(); b.remove(); }); }, 1800);
}
