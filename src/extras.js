'use strict';
// Figurinhas e GIF no chat (botões ao lado do emoji).
// - Figurinhas: feitas de imagens do PC (recorte quadrado), guardadas como anexo WebP de 320×320. A lista fica no
//   perfil; uma figurinha recebida pode ser salva com o botão direito.
// - GIF: busca no GIPHY (a chave fica no perfil de cada um, eu.giphy; não vai no código nem no instalador); o escolhido é baixado e vai como anexo,
//   então chega em quem está na rede sem cada um ir à internet. A chave de teste do GIPHY tem limite de buscas
//   por hora (somando todo mundo): as buscas ficam guardadas 10 min e só saem depois de parar de digitar.

// Chave da API do GIPHY: colada em Configurações > Aplicativo ou recebida de alguém do grupo (menu da pessoa).
// Fica em perfil.json, que as atualizações não tocam. Nunca vai no anúncio nem no registro.
const chaveGiphyValida = (c) => typeof c === 'string' && /^[A-Za-z0-9]{16,64}$/.test(c);
const chaveGiphy = () => (chaveGiphyValida(eu.giphy) ? eu.giphy : '');
function receberChaveGif(m) {
  if (!chaveGiphyValida(m.chave) || m.chave === eu.giphy) return;
  eu.giphy = m.chave; salvarEmBreve();
  aviso(`Chave do GIF recebida de ${st.presenca.get(m.de)?.nome || 'alguém do grupo'}.`);
}
function enviarChaveGif(p) {
  enviarDireto(p.ip, p.porta, { tipo: 'chave-gif', chave: chaveGiphy() });
  aviso(`Chave do GIF enviada para ${p.nome}.`, 'ok');
}
/** Chave mandada no chat (conversa.js): o texto leva a chave, a mensagem vira um cartão com "Usar". */
const CHAVE_GIF_MSG = /^Chave do GIF: ([A-Za-z0-9]{16,64})$/;
function enviarChaveGifNoChat(conversa) {
  const c = chaveGiphy();
  if (!c || !conversa) return;
  enviarMsg(conversa, 'Chave do GIF: ' + c, null, { gk: true });
}
function salvarChaveGif(c, de) {
  if (!chaveGiphyValida(c)) { aviso('Chave inválida.', true); return false; }
  eu.giphy = c; salvarEmBreve();
  aviso(de ? `Chave do GIF de ${de} em uso.` : 'Chave do GIPHY salva.', 'ok');
  if ($('inp-giphy')) $('inp-giphy').value = c;
  return true;
}
function desenharChaveGif(m, minha) {
  const c = CHAVE_GIF_MSG.exec(m.txt)?.[1] || '';
  const box = el('div', 'chave-gif-msg');
  const ic = el('span', 'cg-ic'); ic.append(icone('figurinha'));
  const txt = el('div', 'txt'); txt.append(el('b', '', 'Chave do GIPHY'), el('small', '', c.slice(0, 4) + '•••••' + c.slice(-3)));
  box.append(ic, txt);
  if (!minha) {
    const usando = chaveGiphy() === c;
    const b = el('button', 'btn pequeno', usando ? 'Em uso' : 'Usar'); b.type = 'button'; b.disabled = usando;
    b.onclick = (e) => { e.stopPropagation(); if (salvarChaveGif(c, m.nome)) { b.textContent = 'Em uso'; b.disabled = true; } };
    box.append(b);
  }
  return box;
}
const MAX_FIGURINHAS = 80;

let painelExtra = null;
function fecharPainelExtra() { const p = painelExtra; painelExtra = null; if (p) someAnimado(p, true); }
document.addEventListener('pointerdown', (e) => { if (painelExtra && !painelExtra.contains(e.target) && !e.target.closest('[data-abre-extra]') && !e.target.closest('.menu-app')) fecharPainelExtra(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && painelExtra && !document.querySelector('dialog[open]')) { e.stopPropagation(); fecharPainelExtra(); } }, true);

/** Abre um painel em cima do botão (fecha se já estava aberto por ele). */
function abrirPainelExtra(botao, classe, montar) {
  if (painelExtra) { const era = painelExtra._botao === botao; fecharPainelExtra(); if (era) return null; }
  botao.dataset.abreExtra = '1';
  const p = el('div', 'painel-emoji painel-extra ' + classe);
  p._botao = botao;
  montar(p);
  document.body.append(p);
  const r = botao.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 20)) + 'px';
  p.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px';
  UI.animar(p, [{ opacity: 0, transform: 'translateY(6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: UI.SUAVE });
  painelExtra = p;
  return p;
}

// ------------------------------------------------------------ figurinhas
function abrirFigurinhas(botao, conversa) {
  abrirPainelExtra(botao, 'painel-fig', (p) => {
    const topo = el('div', 'extra-topo'); topo.append(el('span', 'rotulo-secao', 'Figurinhas'));
    const grade = el('div', 'grade-fig');
    const desenhar = () => {
      grade.replaceChildren();
      const nova = el('button', 'fig nova'); nova.type = 'button'; nova.title = 'Nova figurinha'; nova.append(icone('mais'));
      nova.onclick = () => criarFigurinha(desenhar);
      grade.append(nova);
      for (const f of eu.figurinhas) {
        const b = el('button', 'fig'); b.type = 'button';
        const i = el('img'); i.src = urlAnexo(f.nome); i.alt = ''; i.loading = 'lazy';
        b.append(i);
        b.onclick = () => { enviarFigurinha(conversa(), f); fecharPainelExtra(); };
        b.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); UI.abrirMenu({ x: e.clientX, y: e.clientY }, [
          { texto: 'Remover', icone: icone('lixo'), perigo: true, acao: () => { eu.figurinhas = eu.figurinhas.filter((x) => x.nome !== f.nome); salvarEmBreve(); desenhar(); } },
        ]); };
        grade.append(b);
      }
      if (!eu.figurinhas.length) grade.append(el('div', 'extra-vazio', 'Crie uma a partir de uma imagem do PC.'));
    };
    desenhar();
    p.append(topo, grade);
  });
}
/** Imagem do PC -> recorte quadrado -> WebP 320×320 (transparência mantida). */
async function criarFigurinha(depois) {
  const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => {
    const arq = inp.files[0];
    if (!arq) return;
    if (arq.size > 15 * 1024 * 1024) { aviso('Imagem grande demais (máximo 15 MB).', true); return; }
    let bmp;
    try { bmp = await createImageBitmap(arq); } catch { aviso('Não foi possível abrir a imagem.', true); return; }
    const cv = await editarImagem(bmp, { quadrado: true, titulo: 'Nova figurinha', botao: 'Criar', saida: 320 });
    bmp.close();
    if (!cv) return;
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.9));
    try {
      const nome = await invoke('anexo_gravar', new Uint8Array(await blob.arrayBuffer()), { headers: { 'x-ext': 'webp' } });
      temAnexo.set(nome, blob.size);
      eu.figurinhas = [{ nome, tam: blob.size }, ...eu.figurinhas].slice(0, MAX_FIGURINHAS);
      salvarEmBreve();
      depois?.();
    } catch (e) { aviso('Não foi possível criar a figurinha.', true); registrar('erro', 'figurinha: ' + e); }
  };
  inp.click();
}
function enviarFigurinha(conversa, f) {
  enviarMsg(conversa, '', { nome: f.nome, original: 'figurinha.webp', tam: f.tam, mime: 'image/webp', fig: true });
}
/** Figurinha recebida: botão direito -> salvar. */
function salvarFigurinha(a) {
  if (eu.figurinhas.some((x) => x.nome === a.nome)) { aviso('Essa figurinha já está salva.'); return; }
  eu.figurinhas = [{ nome: a.nome, tam: a.tam }, ...eu.figurinhas].slice(0, MAX_FIGURINHAS);
  salvarEmBreve();
  aviso('Figurinha salva.');
}

// ------------------------------------------------------------ GIF (GIPHY)
const cacheGif = new Map(); // busca -> resultados (10 min)
async function buscarGifs(q) {
  const k = q || '§destaques';
  const c = cacheGif.get(k);
  if (c && Date.now() - c.em < 600000) return c.lista;
  const base = 'https://api.giphy.com/v1/gifs/' + (q ? 'search' : 'trending');
  const url = `${base}?api_key=${encodeURIComponent(chaveGiphy())}&limit=24&rating=pg-13&lang=pt&bundle=messaging_non_clips${q ? '&q=' + encodeURIComponent(q) : ''}`;
  // com busca: também o texto escrito, animado (GIPHY Text). Se a chave não permitir, só fica sem eles.
  const texto = q ? fetch(`https://api.giphy.com/v1/text/animate?api_key=${encodeURIComponent(chaveGiphy())}&m=${encodeURIComponent(q.slice(0, 50))}&limit=6`).then((x) => (x.ok ? x.json() : { data: [] })).catch(() => ({ data: [] })) : Promise.resolve({ data: [] });
  const r = await fetch(url);
  if (!r.ok) throw new Error('GIPHY respondeu ' + r.status);
  const d = await r.json();
  d.data = [...((await texto).data || []), ...(d.data || [])];
  const lista = (d.data || []).map((x) => {
    const im = x.images || {};
    const mini = im.fixed_width_small || im.fixed_width || im.preview_gif;
    // para mandar: até ~5 MB, que é o que o chat aguenta bem
    const envio = [im.downsized_medium, im.downsized, im.fixed_width].find((m) => m?.url && Number(m.size || 0) <= 6e6);
    return { id: x.id, mini: mini?.url, url: envio?.url, tam: Number(envio?.size || 0), desc: x.title || 'GIF', dims: [Number(mini?.width) || 1, Number(mini?.height) || 1] };
  }).filter((x) => x.mini && x.url);
  cacheGif.set(k, { em: Date.now(), lista });
  return lista;
}
function abrirGifs(botao, conversa) {
  abrirPainelExtra(botao, 'painel-gif', (p) => {
    const busca = el('input', 'emoji-busca'); busca.placeholder = 'Buscar GIFs'; busca.setAttribute('aria-label', 'Buscar GIFs');
    const grade = el('div', 'grade-gif');
    const rodape = el('div', 'extra-rodape', 'Powered by GIPHY');
    p.append(busca, grade, rodape);
    if (!chaveGiphy()) {
      // sem chave: cola aqui mesmo (ou alguém do grupo manda no chat ou pelo menu da pessoa)
      busca.disabled = true;
      const sem = el('div', 'extra-vazio gif-sem-chave');
      const inp = el('input', 'campo-chave mono'); inp.placeholder = 'Chave do GIPHY'; inp.setAttribute('aria-label', 'Chave do GIPHY'); inp.spellcheck = false; inp.autocomplete = 'off';
      const ok = el('button', 'btn pequeno', 'Salvar'); ok.type = 'button';
      const salvar = () => { if (salvarChaveGif(inp.value.trim())) { fecharPainelExtra(); abrirGifs(botao, conversa); } };
      ok.onclick = salvar; inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); salvar(); } };
      const linha = el('div', 'gif-chave-linha'); linha.append(inp, ok);
      sem.append(el('span', '', 'Sem chave do GIPHY.'), linha);
      grade.append(sem);
      setTimeout(() => inp.focus(), 50);
      return;
    }
    // com chave: dá para mandar para quem está na conversa
    const env = el('button', 'link-gif', 'Enviar chave no chat'); env.type = 'button';
    env.onclick = () => { fecharPainelExtra(); enviarChaveGifNoChat(conversa()); };
    rodape.prepend(env);
    let vez = 0, t = null;
    const mostrar = async () => {
      const minha = ++vez;
      grade.replaceChildren(...Array.from({ length: 9 }, () => el('div', 'gif esqueleto')));
      let lista;
      try { lista = await buscarGifs(busca.value.trim()); } catch (e) { if (minha === vez) grade.replaceChildren(el('div', 'extra-vazio', 'Sem conexão com o GIPHY.')); registrar('aviso', 'gif: ' + e.message); return; }
      if (minha !== vez) return;
      grade.replaceChildren(...lista.map((g) => {
        const b = el('button', 'gif'); b.type = 'button'; b.title = g.desc;
        const i = el('img'); i.src = g.mini; i.alt = g.desc; i.loading = 'lazy';
        b.style.aspectRatio = `${g.dims[0] || 1} / ${g.dims[1] || 1}`;
        b.append(i);
        b.onclick = () => { fecharPainelExtra(); enviarGif(conversa(), g); };
        return b;
      }));
      if (!lista.length) grade.append(estadoVazio('lupa', 'Nada encontrado', 'pequeno extra-vazio'));
    };
    busca.oninput = () => { clearTimeout(t); t = setTimeout(mostrar, 350); };
    mostrar();
    setTimeout(() => busca.focus(), 50);
  });
}
async function enviarGif(conversa, g) {
  try {
    const bytes = await invoke('baixar_gif', { url: g.url });
    // o título do GIPHY vira o nome (sem título: "GIF" e a data, em mandarArquivo)
    const nome = nomeDeArquivo(String(g.desc || '').replace(/\s+GIF\b.*$/i, '')) || 'gif';
    const f = new File([new Uint8Array(bytes)], nome + '.gif', { type: 'image/gif' });
    await mandarArquivo(conversa, f, 'image/gif', { gif: true });
  } catch (e) { aviso('Não foi possível enviar o GIF.', true); registrar('erro', 'gif: ' + e); }
}
