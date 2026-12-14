'use strict';
// Nomes dos emojis em português, para a busca do painel de emojis (emojis.js). Uma linha por emoji: "emoji palavras".
const EMOJI_NOMES = new Map(`
😀 sorriso feliz alegre
😃 sorriso feliz olhos grandes
😄 sorriso feliz rindo
😁 sorrisão dentes
😆 rindo risada olhos fechados
😅 suor nervoso aliviado risada
🤣 rolando de rir risada kkk
😂 chorando de rir risada kkk lágrimas
🙂 sorriso leve
🙃 de cabeça para baixo ironia
🫠 derretendo vergonha
😉 piscadinha piscando
😊 sorriso corado fofo
😇 anjo inocente auréola
🥰 apaixonado corações amor
😍 olhos de coração apaixonado amor
🤩 estrelas deslumbrado uau
😘 beijo coração
😗 beijo
😚 beijo olhos fechados
😙 beijo sorriso
🥲 sorriso com lágrima emocionado
😋 delícia gostoso língua
😛 língua
😜 língua piscando zoeira
🤪 maluco doido zoeira
😝 língua olhos fechados
🤑 dinheiro rico grana
🤗 abraço
🤭 risadinha mão na boca ops
🫢 surpresa mão na boca
🫣 espiando vergonha medo
🤫 silêncio segredo psiu
🤔 pensando hmm dúvida
🫡 continência sentido
🤐 boca fechada zíper segredo
🤨 desconfiado sobrancelha
😐 neutro sério
😑 sem expressão tédio
😶 sem boca mudo
🫥 invisível tracejado
😏 sorriso de lado malícia
😒 desconfiado chateado
🙄 revirando os olhos tédio
😬 constrangido dentes ops
😮‍💨 suspiro alívio cansado
🤥 mentiroso pinóquio
😌 aliviado tranquilo
😔 triste pensativo
😪 sono cansado
🤤 babando
😴 dormindo sono zzz
😷 máscara doente
🤒 doente febre termômetro
🤕 machucado curativo
🤢 enjoado náusea
🤮 vomitando
🤧 espirro gripe
🥵 calor quente
🥶 frio gelado
🥴 tonto bêbado
😵 tonto desmaiado
😵‍💫 tonto espiral confuso
🤯 cabeça explodindo chocado
🤠 caubói chapéu
🥳 festa comemorando aniversário
🥸 disfarce óculos bigode
😎 óculos escuros estiloso legal
🤓 nerd óculos
🧐 monóculo curioso analisando
😕 confuso
🫤 boca torta incerto
😟 preocupado
🙁 triste
😮 boca aberta surpreso
😯 surpreso
😲 espantado chocado
😳 vergonha corado envergonhado
🥺 pidão carinha de pena por favor
🥹 segurando o choro emocionado
😦 assustado
😧 angustiado
😨 com medo
😰 ansioso suor medo
😥 triste aliviado
😢 chorando lágrima triste
😭 chorando muito berrando
😱 gritando de medo pânico
😖 confuso frustrado
😣 perseverante
😞 decepcionado
😓 suor frio
😩 cansado exausto
😫 muito cansado
🥱 bocejo sono tédio
😤 bufando orgulho bravo
😡 bravo raiva vermelho
😠 bravo raiva
🤬 xingando palavrão raiva
😈 diabinho sorrindo
👿 diabinho bravo
💀 caveira morri kkk
☠️ caveira ossos perigo
💩 cocô merda
🤡 palhaço
👹 ogro monstro
👺 goblin
👻 fantasma
👽 alienígena et
👾 monstro jogo arcade
🤖 robô
😺 gato sorrindo
😸 gato sorrisão
😹 gato chorando de rir
😻 gato apaixonado
😼 gato sorriso de lado
😽 gato beijo
🙀 gato assustado
😿 gato chorando
😾 gato bravo
👋 tchau oi acenando mão
🤚 mão levantada
🖐️ mão aberta dedos
✋ mão pare
🖖 vulcano spock
🫱 mão para a direita
🫲 mão para a esquerda
👌 ok perfeito
🤌 italiano dedos juntos
🤏 pouquinho
✌️ paz vitória dois
🤞 dedos cruzados sorte
🫰 coração com os dedos
🤟 te amo rock
🤘 rock chifrinho metal
🤙 me liga hang loose
👈 apontando esquerda
👉 apontando direita
👆 apontando para cima
🖕 dedo do meio
👇 apontando para baixo
☝️ indicador para cima um
🫵 você apontando
👍 joinha legal sim curti
👎 não curti negativo
✊ punho fechado
👊 soco
🤛 soquinho esquerda
🤜 soquinho direita
👏 palmas aplausos
🙌 mãos para cima comemorando
🫶 coração com as mãos
👐 mãos abertas
🤲 mãos juntas
🤝 aperto de mão acordo
🙏 por favor obrigado reza
✍️ escrevendo
💅 unha esmalte
🤳 selfie
💪 forte músculo braço
🦾 braço robótico
🦵 perna
🦶 pé
👂 orelha ouvido
👃 nariz
🧠 cérebro inteligente
👀 olhos olhando de olho
👁️ olho
👅 língua
👄 boca lábios
🫦 mordendo o lábio
🙋 levantando a mão eu
🙆 ok braços
🙅 não braços cruzados
🤷 sei lá dar de ombros
🤦 facepalm mão na cara
🙇 reverência desculpa
💁 informação
🧏 surdo
🕺 dançando dança
💃 dançarina dança
🏃 correndo corrida
🚶 andando caminhando
🧍 em pé
🧎 ajoelhado
❤️ coração vermelho amor
🧡 coração laranja
💛 coração amarelo
💚 coração verde
💙 coração azul
💜 coração roxo
🖤 coração preto
🤍 coração branco
🤎 coração marrom
💔 coração partido
❤️‍🔥 coração em chamas
❤️‍🩹 coração curado
💕 dois corações
💞 corações girando
💓 coração batendo
💗 coração crescendo
💖 coração brilhando
💘 coração flecha cupido
💝 coração presente
💟 coração enfeite
💯 cem pontos perfeito
💢 raiva símbolo
💥 explosão bum
💫 tonto estrelinhas
💦 gotas suor água
💨 vento correndo fumaça
🕳️ buraco
💬 balão fala mensagem
💭 balão pensamento
💤 dormindo zzz
✨ brilho estrelinhas
🔥 fogo pegando fogo
⭐ estrela
🌟 estrela brilhante
⚡ raio energia
✅ certo feito ok
☑️ marcado
✔️ certo
❌ errado x não
❎ x
⚠️ atenção aviso
❓ pergunta interrogação
❔ pergunta
❗ exclamação
‼️ exclamação dupla
⁉️ exclamação interrogação
🚫 proibido
⛔ proibido entrada
🔞 maior de 18
♻️ reciclar
🆗 ok
🆒 cool legal
🆕 novo
🆙 up
🔴 círculo vermelho bolinha
🟠 círculo laranja
🟡 círculo amarelo
🟢 círculo verde
🔵 círculo azul
🟣 círculo roxo
⚫ círculo preto
⚪ círculo branco
🎵 nota musical música
🎶 notas musicais música
➕ mais
➖ menos
✖️ vezes multiplicar
➗ dividir
💲 dinheiro cifrão
©️ copyright
®️ registrado
™️ marca
🐶 cachorro cão
🐱 gato
🐭 rato
🐹 hamster
🐰 coelho
🦊 raposa
🐻 urso
🐼 panda
🐨 coala
🐯 tigre
🦁 leão
🐮 vaca
🐷 porco
🐸 sapo
🐵 macaco
🙈 macaco não vejo
🙉 macaco não ouço
🙊 macaco não falo
🐔 galinha
🐧 pinguim
🐦 pássaro
🐤 pintinho
🦆 pato
🦅 águia
🦉 coruja
🦇 morcego
🐺 lobo
🐗 javali
🐴 cavalo
🦄 unicórnio
🐝 abelha
🐛 lagarta
🦋 borboleta
🐌 caracol
🐞 joaninha
🐜 formiga
🕷️ aranha
🐢 tartaruga
🐍 cobra
🦎 lagarto
🐙 polvo
🦑 lula
🦀 caranguejo
🐟 peixe
🐠 peixe tropical
🐬 golfinho
🐳 baleia
🦈 tubarão
🐊 jacaré crocodilo
🐅 tigre
🐆 leopardo onça
🦓 zebra
🦍 gorila
🐘 elefante
🦒 girafa
🐐 cabra bode
🐑 ovelha
🦙 lhama
🐕 cachorro
🐈 gato
🐓 galo
🦃 peru
🦚 pavão
🦜 papagaio
🐇 coelho
🐿️ esquilo
🦔 ouriço
🐾 patas pegadas
🌵 cacto
🎄 árvore de natal
🌲 pinheiro
🌳 árvore
🌴 coqueiro palmeira praia
🌱 broto planta
🌿 erva folha
🍀 trevo sorte
🍁 folha de bordo outono
🍂 folhas outono
🍄 cogumelo
🌷 tulipa flor
🌹 rosa flor
🌺 hibisco flor
🌸 flor de cerejeira
🌼 flor
🌻 girassol
🌞 sol com rosto
🌝 lua cheia rosto
🌚 lua nova rosto
🌙 lua noite
🌎 mundo terra planeta
🪐 planeta saturno
☀️ sol
⛅ sol entre nuvens
☁️ nuvem
🌧️ chuva
⛈️ tempestade trovoada
🌩️ raio trovão
❄️ neve floco frio
☃️ boneco de neve
🌈 arco-íris
🌊 onda mar
🍏 maçã verde
🍎 maçã
🍐 pera
🍊 laranja
🍋 limão
🍌 banana
🍉 melancia
🍇 uva
🍓 morango
🫐 mirtilo
🍒 cereja
🍑 pêssego
🥭 manga
🍍 abacaxi
🥥 coco
🥝 kiwi
🍅 tomate
🥑 abacate
🍆 berinjela
🥔 batata
🥕 cenoura
🌽 milho
🌶️ pimenta
🥒 pepino
🥦 brócolis
🧄 alho
🧅 cebola
🍞 pão
🥐 croissant
🥖 baguete pão
🧀 queijo
🥚 ovo
🍳 ovo frito frigideira
🥓 bacon
🥩 carne bife
🍗 frango coxinha
🍖 carne osso
🌭 cachorro-quente
🍔 hambúrguer lanche
🍟 batata frita
🍕 pizza
🥪 sanduíche
🌮 taco
🌯 burrito
🥗 salada
🍝 macarrão espaguete
🍜 lámen miojo
🍲 sopa panela
🍛 curry arroz
🍣 sushi
🍱 bentô
🥟 pastel guioza
🍤 camarão
🍙 bolinho de arroz
🍚 arroz
🍦 sorvete casquinha
🍧 raspadinha
🍨 sorvete
🍩 rosquinha donut
🍪 biscoito cookie
🎂 bolo de aniversário
🍰 bolo fatia
🧁 cupcake
🍫 chocolate
🍬 bala
🍭 pirulito
🍮 pudim
🍯 mel
🍿 pipoca
🥤 refrigerante copo
🧃 suco caixinha
☕ café
🍵 chá
🍺 cerveja
🍻 brinde cervejas
🥂 brinde taças champanhe
🍷 vinho
🥃 uísque dose
🍸 drinque coquetel
🍹 drinque tropical
🧉 chimarrão mate
🍾 champanhe garrafa
🧊 gelo
⚽ futebol bola
🏀 basquete
🏈 futebol americano
⚾ beisebol
🎾 tênis
🏐 vôlei
🏉 rúgbi
🎱 sinuca bola oito
🏓 pingue-pongue
🏸 badminton
🥊 boxe luva
🥋 judô quimono
⛳ golfe
🎣 pescaria
🎽 corrida camiseta
🛹 skate
⛸️ patinação
🎿 esqui
🏂 snowboard
🏋️ academia peso
🤸 ginástica estrela
🏆 troféu campeão
🥇 medalha ouro primeiro
🥈 medalha prata segundo
🥉 medalha bronze terceiro
🏅 medalha
🎖️ medalha militar
🎫 ingresso
🎟️ ingressos
🎪 circo
🎭 teatro
🎨 pintura arte
🎬 filme cinema claquete
🎤 microfone karaokê
🎧 fone de ouvido
🎼 partitura
🎹 piano teclado
🥁 bateria tambor
🎷 saxofone
🎺 trompete
🎸 guitarra violão
🎻 violino
🎲 dado jogo
♟️ xadrez
🎯 alvo dardo
🎳 boliche
🎮 videogame controle jogo
🕹️ joystick fliperama
🧩 quebra-cabeça
🎰 caça-níquel
🎉 festa confete parabéns
🎊 confete festa
🎈 balão festa
🎁 presente
🎀 laço
🪅 piñata
⌚ relógio
📱 celular
💻 notebook computador
⌨️ teclado
🖥️ computador monitor pc
🖱️ mouse
💽 disco
💾 disquete salvar
💿 cd
📀 dvd
📷 câmera foto
📸 câmera flash foto
📹 filmadora
🎥 câmera de cinema
📞 telefone
☎️ telefone antigo
📺 televisão tv
📻 rádio
🎙️ microfone estúdio podcast
⏰ despertador
⌛ ampulheta
⏳ ampulheta tempo
📡 antena satélite
🔋 bateria
🔌 tomada
💡 lâmpada ideia
🔦 lanterna
🕯️ vela
💸 dinheiro voando gastei
💵 dinheiro nota
💰 saco de dinheiro
💳 cartão
💎 diamante
🔧 chave inglesa
🔨 martelo
🛠️ ferramentas
⚙️ engrenagem configuração
🔫 pistola
💣 bomba
🔪 faca
🗡️ espada adaga
⚔️ espadas
🛡️ escudo
🔮 bola de cristal
💊 remédio pílula
💉 injeção vacina
🧪 tubo de ensaio
🌡️ termômetro
🧹 vassoura
🧻 papel higiênico
🚽 vaso privada
🛁 banheira
🔑 chave
🗝️ chave antiga
🚪 porta
🛏️ cama
🛋️ sofá
📦 caixa pacote
✉️ envelope carta
📩 mensagem envelope
📝 anotação
📌 alfinete fixar
📎 clipe
✂️ tesoura
🔒 cadeado fechado
🔓 cadeado aberto
🚗 carro
🚕 táxi
🏎️ carro de corrida
🚓 polícia viatura
🚑 ambulância
🚒 bombeiros
🚚 caminhão
🏍️ moto
🚲 bicicleta
🛴 patinete
✈️ avião viagem
🚀 foguete
🛸 disco voador
🚁 helicóptero
⛵ barco veleiro
🚢 navio
🏠 casa
🏢 prédio
🏰 castelo
🗼 torre
🗽 estátua da liberdade
🎡 roda-gigante
🎢 montanha-russa
🌋 vulcão
🏖️ praia guarda-sol
🏝️ ilha
`.trim().split('\n').map((l) => { const i = l.indexOf(' '); return [l.slice(0, i), l.slice(i + 1)]; }));

/** Sem acento e minúsculo, para "coracao" achar "coração". */
const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
