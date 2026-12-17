# RVC!

Voz, chat e transmissão de tela para um grupo de amigos. Sem servidor, sem conta, sem assinatura.

[![English](https://img.shields.io/badge/English-444?style=for-the-badge)](README.md) [![Português](https://img.shields.io/badge/Portugu%C3%AAs-2b6cb0?style=for-the-badge)](README.pt-BR.md)

[![Baixar para Windows](https://img.shields.io/badge/Baixar-RVC--Setup.exe-2ea44f?style=for-the-badge)](https://github.com/Fekaziroh/rvc-releases/releases/latest)
[![Versão](https://img.shields.io/github/v/release/Fekaziroh/rvc-releases?include_prereleases&style=for-the-badge&label=vers%C3%A3o&color=444)](https://github.com/Fekaziroh/rvc-releases/releases)
[![Novidades](https://img.shields.io/badge/novidades-444?style=for-the-badge)](CHANGELOG.md)

> [!NOTE]
> O RVC é um projeto independente, feito por hobby, sem ligação com a Famatech (Radmin VPN), o Tailscale ou qualquer outro app de voz. Código do grupo, Tailscale e conversas cifradas chegam com a versão 1.3.

![Tela inicial do RVC!](docs/img/inicio-pt.png)

## O que faz

- **Salas de voz.** Qualquer um cria um servidor e os canais; os amigos entram com um clique.
- **Transmissão de tela sem teto de qualidade.** 1080p, 1440p ou resolução nativa, de 30 a 90 qps, codificada na placa de vídeo. Som do PC inteiro ou de uma janela só.
- **Jogar junto.** Passe teclado, mouse ou um controle virtual para quem está assistindo.
- **Chat.** Nas salas e no privado, com fotos, vídeo, áudio, GIFs, figurinhas, enquetes e reações.
- **Amigos.** Nome de usuário, pedidos de amizade, amigos e servidores em comum.
- **Visual.** Temas de vidro (Aero, Claro, Escuro, Cor) e fundos animados.

Só Windows 10 e 11.

## Por dentro

### Servidores e salas

Cada servidor tem os seus canais de voz e a lista de quem está online. Canal vazio fica livre: o primeiro que clicar hospeda, e os outros entram com um clique. Clique numa pessoa para ver o perfil, o que ela está jogando e mandar mensagem.

![Servidor com salas, conversas e a lista de online](docs/img/servidor-pt.png)

### Conversa

Chat da sala e privado, também em grupo. As mensagens vão de PC para PC; quem estava offline recebe quando voltar.

![Conversa em grupo](docs/img/conversa-pt.png)

### Transmissão de tela

Clique em transmitir, escolha a tela ou a janela e defina **Qualidade** (1080p, 1440p, nativa) e **Quadros por segundo** (30, 60, 90), com prévia ao vivo. A taxa é calculada sozinha: cerca de 6 Mbps em 1080p60, menos com a tela parada. Se a conexão ou o PC não aguentar, o app mantém os quadros e baixa a resolução.

Cada espectador recebe uma cópia da transmissão, então o upload necessário é mais ou menos *taxa × espectadores*.

### Visual

Tema, fundo e botões ficam em Configurações, ou no botão direito do fundo, no menu rápido.

| Configurações | Menu rápido |
|---|---|
| ![Configurações de aparência](docs/img/aparencia-pt.png) | ![Menu rápido com temas e fundos](docs/img/temas-pt.png) |

## Como funciona a rede

Não existe servidor do RVC. Os apps se acham numa rede que o grupo já tem e conversam direto, de PC para PC:

- **Radmin VPN** ou **Tailscale** (rede local virtual);
- **IPv6**, trocando um código curto. Funciona mesmo com CGNAT, desde que a operadora dos dois tenha IPv6;
- **IPv4 público**, com o mesmo código, mas precisa de IP público de verdade (com CGNAT não funciona).

Um **código do grupo** opcional cifra os anúncios: só quem tem o mesmo código vê e conecta.

## Começando

1. Todos entram na mesma rede: uma rede do Radmin VPN ou a mesma conta do Tailscale (ou usam IPv6, veja acima).
2. Instale o RVC! e escolha o seu nome e nome de usuário.
3. Os amigos da rede aparecem sozinhos. Crie um servidor, mande o convite e converse.

## Instalar

1. Baixe o `rvc_<versão>_x64-setup.exe` em [Releases](../../releases/latest).
2. O Windows mostra "O Windows protegeu o seu PC" porque o instalador não tem certificado pago: clique em **Mais informações** e **Executar assim mesmo**.
3. As atualizações chegam sozinhas e são conferidas com a chave de assinatura do projeto antes de instalar.

## Privacidade e segurança

Sem conta, sem servidor próprio, sem telemetria.

**O que fica no seu PC** (`%LOCALAPPDATA%\app.sala.voz`): perfil, amigos e servidores; conversas, cifradas com a sua conta do Windows (DPAPI); anexos recebidos; registros do app, sem endereços IP. Apagar a pasta apaga tudo.

**O que vai direto para os seus amigos:** voz, câmera, transmissão e mensagens, de PC para PC. As mensagens são assinadas com a chave de cada pessoa e as privadas são cifradas (AES-GCM, chave combinada por par). Se a chave de alguém mudar, o app avisa e ignora a chave nova até você confiar nela.

**O que vai para a internet:**

| Quando | Para onde | O que vai |
|---|---|---|
| Ao abrir e a cada 6 h | GitHub | pedido da versão mais nova |
| Link numa mensagem | o site do link | o pedido da página, para montar a prévia (dá para desligar) |
| Clima no relógio (opcional) | Open-Meteo | a cidade escolhida |
| GIFs (só com chave própria) | Giphy | o que você buscar |
| Tocar na sala | YouTube / SoundCloud | o vídeo ou a música escolhida |
| Conexão por IPv6 / IP público | servidor STUN do Google | um pedido para descobrir o seu endereço público |

Para relatar uma falha de segurança, veja [SECURITY.md](SECURITY.md).

## Compilar

Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

[MIT](LICENSE). Componentes de terceiros: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
