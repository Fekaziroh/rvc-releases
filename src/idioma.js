'use strict';
// Idioma: o app é escrito em português. Em inglês, cada texto da interface é trocado pela tradução na hora em que
// aparece na tela (MutationObserver), sem mexer no resto do código. Texto de outras pessoas (mensagens, nomes, bios)
// fica como veio. Texto novo no app: acrescentar aqui (o que não está na lista aparece em português).

/** Datas e horas no idioma escolhido (a conta do chat continua com vírgula). */
const local = () => (typeof eu !== 'undefined' && eu.idioma === 'en' ? 'en-US' : 'pt-BR');

const EN = {
  // geral
  'Salas': 'Rooms', 'Canais': 'Channels', 'Conversas': 'Chats', 'Voz conectada': 'Voice connected', 'Cancelar': 'Cancel', 'AO VIVO': 'LIVE',
  'Escolha uma conversa': 'Pick a chat', 'Chamar': 'Call', 'Online ·': 'Online ·', 'Offline ·': 'Offline ·', 'Voltar': 'Back', 'Pular': 'Skip',
  'Continuar': 'Continue', 'Fechar': 'Close', 'Fechar (Esc)': 'Close (Esc)', 'Salvar': 'Save', 'Copiar': 'Copy', 'Colar': 'Paste', 'Recortar': 'Cut',
  'Selecionar tudo': 'Select all', 'Abrir': 'Open', 'Abrir pasta': 'Open folder', 'Ver': 'View', 'Editar': 'Edit', 'Pronto': 'Done', 'Remover': 'Remove',
  'Apagar': 'Delete', 'Apagar…': 'Delete…', 'Excluir': 'Delete', 'Criar': 'Create', 'Depois': 'Later', 'Novo': 'New', 'Obrigatório': 'Required', 'Ok': 'OK', 'Usar': 'Use',
  'Escolher': 'Choose', 'Escolher…': 'Choose…', 'Trocar': 'Change', 'Definir': 'Set', 'Tirar': 'Clear', 'Nenhum': 'None', 'Padrão': 'Default',
  'Automático': 'Automatic', 'Automática': 'Automatic', 'Auto': 'Auto', 'Personalizado': 'Custom', 'Opcional': 'Optional', 'Mais': 'More',
  'Carregando…': 'Loading…', 'Procurando…': 'Searching…', 'Medindo…': 'Measuring…', 'Enviando…': 'Sending…', 'Chamando…': 'Calling…',
  'Copiado.': 'Copied.', 'Lembrete cancelado.': 'Reminder canceled.', 'Tom de pele': 'Skin tone', 'Links': 'Links', 'Nenhum arquivo': 'No files', 'Nenhum link': 'No links', 'Ir para a mensagem': 'Go to message', 'Texto longo vai como arquivo.': 'Long text will be sent as a file.', 'Marcar como lido': 'Mark as read', 'Mencionar': 'Mention', 'Emoji pelo nome': 'Emoji by name', 'Buscar na conversa': 'Search in conversation', 'Abrir link': 'Open link', 'Copiar link': 'Copy link', 'Link copiado.': 'Link copied.', 'Não foi possível concluir.': 'Could not finish.', 'Não foi possível carregar.': 'Could not load.', 'Nada encontrado': 'Nothing found',
  'Nada aqui': 'Nothing here', 'Buscar': 'Search', 'Procurar': 'Search', 'Início': 'Home', 'Sair': 'Leave', 'Entrar': 'Join', 'Minimizar': 'Minimize',
  'Maximizar': 'Maximize', 'Restaurar': 'Restore', 'Recolher': 'Collapse', 'Recolher a coluna': 'Collapse column', 'Esconder': 'Hide', 'Anterior': 'Previous',
  'Próxima': 'Next', 'Baixar': 'Download', 'Mostrar na pasta': 'Show in folder', 'Você': 'You', 'Você:': 'You:', 'Alguém': 'Someone', 'Amigo': 'Friend',
  'A pessoa': 'This person', 'A outra pessoa': 'The other person', 'Sem nome': 'No name', 'Olá': 'Hi', 'Hoje': 'Today', 'Ontem': 'Yesterday',
  'Livre': 'Empty', 'pessoas': 'people', 'Sala': 'Room', 'Online': 'Online', 'Offline': 'Offline', 'Offline agora': 'Offline now', 'Grupo': 'Group', 'Nome': 'Name',
  // primeiro uso e perfil
  'Bem-vindo ao RVC!': 'Welcome to RVC!', 'Crie seu perfil.': 'Create your profile.', 'Apelido': 'Display name', 'Nome de usuário': 'Username', 'Perfil': 'Profile',
  'Escolher foto': 'Choose photo', 'Cor do perfil': 'Profile color', 'Formato da foto': 'Photo shape', 'Arredondado': 'Rounded', 'Redondo': 'Round', 'Bio': 'Bio',
  'Aparência': 'Appearance', 'Microfone': 'Microphone', 'Ouvir minha voz': 'Hear my voice', 'Falar': 'Talk', 'Detecção automática': 'Voice activity',
  'Apertar para falar': 'Push to talk', 'Tecla': 'Key', 'Preferências': 'Preferences', 'Ao fechar a janela': 'When closing the window',
  'Minimizar na bandeja': 'Minimize to tray', 'Avisar mensagens novas': 'Notify new messages', 'Sons do app': 'App sounds', 'Relógio': 'Clock', 'Clima': 'Weather',
  'Abrir com o Windows': 'Start with Windows', 'Tudo pronto': 'All set', 'Você está no grupo': "You're in the group", 'Configuração inicial': 'Initial setup',
  'Nome ou apelido': 'Name or nickname', 'Cidade': 'City', 'Seu nome': 'Your name', 'Escolha um nome.': 'Pick a name.', 'Entrar no RVC!': 'Enter RVC!',
  'Escolha seu nome de usuário': 'Choose your username', 'Único para cada usuário e inalterável.': 'Unique to each user and permanent.', 'Inalterável': 'Permanent',
  'Único e inalterável': 'Unique and permanent', 'Nome exibido': 'Display name', 'Meu perfil': 'My profile', 'Foto, banner, nome e moldura': 'Photo, banner, name and frame',
  'Foto': 'Photo', 'Remover foto': 'Remove photo', 'Banner': 'Banner', 'Escolher banner': 'Choose banner', 'Moldura da foto': 'Photo frame', 'Fonte do nome': 'Name font', 'Título': 'Heading', 'Texto miúdo': 'Subtext', 'Lista': 'List', 'Lista numerada': 'Numbered list', 'Suave': 'Smooth', 'Faixas': 'Stripes', 'Repetido': 'Repeating', 'Mais uma cor': 'Add a color', 'Tirar a última cor': 'Remove last color', 'Aurora': 'Aurora', 'Lava': 'Lava', 'Bandeira': 'Flag', 'Doce': 'Candy', 'Contorno do nome': 'Name outline', 'Pronomes': 'Pronouns', 'Sobre mim': 'About me', 'Efeito do perfil': 'Profile effect', 'Nota': 'Note', 'Só você vê': 'Only you can see this', 'Sombra do nome': 'Name shadow', 'Verde': 'Green',
  'Gradiente do nome': 'Name gradient', 'Gradiente do perfil': 'Profile gradient', 'Como os amigos te veem': 'How friends see you', 'Trocar foto': 'Change photo',
  'Ajustar foto': 'Adjust photo', 'Zoom': 'Zoom', 'Tirar foto': 'Take photo', 'Editar perfil': 'Edit profile', 'Ver perfil': 'View profile',
  'Copiar nome de usuário': 'Copy username', 'Só letras, números, _ e .': 'Only letters, numbers, _ and .', 'Já está em uso': 'Already taken',
  'Nome de usuário já definido': 'Username already set', 'Imagem grande demais (máximo 15 MB).': 'Image too large (15 MB max).',
  'Não foi possível abrir a imagem.': 'Could not open the image.', 'Não foi possível abrir.': 'Could not open.', 'GIF grande demais: a foto fica estática.': 'GIF too large: the photo will be static.', 'Passa do limite do Radmin (100 Mbps).': 'Over the Radmin limit (100 Mbps).', 'Imagem inválida.': 'Invalid image.', 'Seu status': 'Your status', 'Mudar status': 'Change status',
  'Status personalizado': 'Custom status', 'Ex.: 🎮 jogando até tarde': 'E.g.: 🎮 gaming late', 'Disponível': 'Online', 'Ausente': 'Away', 'Ocupado': 'Busy',
  'Invisível': 'Invisible', 'Sem notificações': 'No notifications', 'Cor tirada da sua foto': 'Color from your photo', 'Escolher uma cor': 'Pick a color',
  'Transparente': 'Transparent', 'Foto de vidro, sem cor': 'Glass photo, no color', 'Código da cor': 'Color code', 'Pegar uma cor da tela': 'Pick a color from the screen',
  'Outra cor': 'Other color', 'Personalizar': 'Customize', 'Mais em Aparência': 'More in Appearance', 'Redonda': 'Round', 'Quadrada': 'Square', 'Sem borda': 'No border', 'A minha': 'Mine', 'Cor do neon': 'Neon color',
  // configurações
  'Configurações': 'Settings', 'Seções': 'Sections', 'Voz e câmera': 'Voice and camera', 'Microfone, saída e câmera': 'Microphone, output and camera',
  'Tema, fundo e telas': 'Theme, background and screens', 'Sons': 'Sounds', 'Pacotes e avisos': 'Packs and alerts', 'Aplicativo': 'App',
  'Atualizações e privacidade': 'Updates and privacy', 'Rede': 'Network', 'VPN e conexão': 'VPN and connection', 'Sobre': 'About',
  'Versão e novidades': 'Version and news', 'Saída de áudio': 'Audio output', 'Câmera': 'Camera', 'Volume do microfone': 'Microphone volume',
  'Atalho para alternar': 'Toggle shortcut', 'Sensibilidade': 'Sensitivity', 'Redução de ruído': 'Noise suppression', 'Cancelamento de eco': 'Echo cancellation', 'Chave mudou': 'Key changed', 'Desenhar': 'Draw', 'Parar de desenhar': 'Stop drawing', 'Pode ser outro PC usando esse nome. Confira com a pessoa.': 'It may be another PC using this name. Check with them.', 'Confiar': 'Trust', 'Aceitar a chave nova': 'Accept the new key', 'Sobreposição': 'Overlay', 'Quem está na chamada': 'Who is in the call', 'Canto': 'Corner', 'Em tela cheia, jogando pela live': 'In full screen, playing through the stream', 'Em cima, à esquerda': 'Top left', 'Em cima, à direita': 'Top right', 'Embaixo, à esquerda': 'Bottom left', 'Embaixo, à direita': 'Bottom right', 'Ocultar': 'Hide', 'Tirar': 'Remove', 'Tirar o controle de todos': 'Take control from everyone',
  'Funciona com o jogo em foco': 'Works while a game is focused', 'Volume mínimo para abrir o microfone': 'Minimum volume to open the mic', 'Padrão do Windows': 'Windows default',
  'Testar microfone': 'Test microphone', 'Parar de ouvir': 'Stop listening', 'Configurações de áudio': 'Audio settings', 'Dispositivo sem nome': 'Unnamed device',
  'Pacote': 'Pack', 'Som de digitar': 'Typing sound', 'Pesado': 'Heavy', 'Bolha': 'Bubble', 'Vidro': 'Glass', 'Gota': 'Drop', 'Tocar som em': 'Play sound on',
  'Volume dos sons do app': 'App sound volume', 'Pacote de': 'Pack:', 'Do pacote': 'From pack', 'Ouvir': 'Listen',
  'Tema': 'Theme', 'Destaque': 'Accent', 'Painéis': 'Panels', 'Texto': 'Text', 'Transparência': 'Transparency', 'Vidro fosco': 'Frosted glass',
  'Desfoque do fundo nos painéis': 'Background blur on panels', 'Borda com brilho': 'Glowing border', 'Salvos': 'Saved', 'Salvar estas cores': 'Save these colors',
  'Ícone do app': 'App icon', 'Fundo': 'Background', 'Estilo': 'Style', 'Céu': 'Sky', 'Pasto': 'Meadow', 'Onda': 'Wave', 'Bolhas': 'Bubbles', 'Gradiente': 'Gradient',
  'Cores': 'Colors', 'Hora do dia': 'Time of day', 'Desligada: sempre de dia': 'Off: always daytime', 'Acompanha a hora e o clima': 'Follows the time and weather',
  'Bolhas mexendo': 'Moving bubbles', 'Acompanham o mouse': 'Follow the mouse', 'Fundo mexendo': 'Moving background', 'Céu mexendo': 'Moving sky',
  'Onda mexendo': 'Moving wave', 'Pasto mexendo': 'Moving meadow', 'Nuvens, pássaros, estrelas e chuva': 'Clouds, birds, stars and rain',
  'Nuvens andando e morros que acompanham o mouse': 'Drifting clouds and hills that follow the mouse', 'Cor de cima': 'Top color', 'Cor de baixo': 'Bottom color',
  'Mouse': 'Mouse', 'Rastro': 'Trail', 'Cor': 'Color', 'Luz': 'Light', 'Brilhos': 'Sparkles', 'Folhas': 'Leaves', 'Mensagens': 'Messages', 'Linhas': 'Lines',
  'Caixas': 'Boxes', 'Clássico': 'Classic', 'Sua caixa de texto': 'Your text box', 'Cor do texto': 'Text color', 'Borda': 'Border', 'Cor da borda': 'Border color',
  'Forma': 'Shape', 'Brilho': 'Glow', 'Botões e movimento': 'Buttons and motion', 'Botões': 'Buttons', 'Gel': 'Gel', 'Modo calmo': 'Calm mode',
  'Sem animações': 'No animations', 'Aba do meio': 'Middle tab', 'Telas e painéis': 'Screens and panels', 'Voltar ao padrão': 'Reset to default',
  'Largura automática': 'Automatic width', 'Pequena': 'Small', 'Média': 'Medium', 'Grande': 'Large', 'Aero': 'Aero', 'Claro': 'Light', 'Escuro': 'Dark', 'Céu automático': 'Automatic sky', 'Preto': 'Black',
  'Azul': 'Blue', 'Verde-água': 'Teal', 'Folha': 'Leaf', 'Sol': 'Sun', 'Rosa': 'Pink', 'Lilás': 'Lilac', 'Branco': 'White', 'Automático (segue o tema)': 'Automatic (follows the theme)',
  'Vidro claro': 'Clear glass', 'Vidro fumê': 'Smoked glass', 'Fogo': 'Fire', 'Arco-íris': 'Rainbow', 'Gelo': 'Ice', 'Ouro': 'Gold', 'Mar': 'Sea', 'Aqua': 'Aqua',
  'Pôr do sol': 'Sunset', 'Ametista': 'Amethyst', 'Noite': 'Night', 'Chiclete': 'Bubblegum', 'Ângulo': 'Angle', 'Lagoa': 'Lagoon', 'Pérola': 'Pearl',
  'Crepúsculo': 'Dusk', 'Âmbar': 'Amber', 'Circuito': 'Circuit', 'Zen': 'Zen', 'Cristal': 'Crystal', 'Simples': 'Simple', 'Cromo': 'Chrome', 'Neon': 'Neon',
  'Orvalho': 'Dew', 'Recado': 'Note', 'Console': 'Console', 'Original': 'Original', 'Segure: versão A ou B': 'Hold: version A or B',
  'Seu IP Radmin': 'Your Radmin IP', 'IPs dos amigos': "Friends' IPs", 'Para quem não aparece na lista': "For friends who don't show up",
  'Conexão': 'Connection', 'Caminho': 'Route', 'Só VPN': 'VPN only', 'Só IPv6': 'IPv6 only', 'Seu código': 'Your code', 'Códigos dos amigos': "Friends' codes",
  'Janela': 'Window', 'Minimizar na bandeja ao fechar': 'Minimize to tray on close', 'Atalhos Ctrl+1, 2 e 3': 'Ctrl+1, 2 and 3 shortcuts',
  'Ctrl+1 Início · Ctrl+2 Servidor · Ctrl+3 Mensagens': 'Ctrl+1 Home · Ctrl+2 Server · Ctrl+3 Messages', 'Abrir lives sozinho': 'Open streams automatically',
  'Desligado: só abre ao clicar em Assistir': 'Off: only opens when you click Watch', 'Confirmação de leitura': 'Read receipts',
  'Desligada: ninguém vê sua leitura e você não vê a dos outros': "Off: nobody sees your read receipts and you don't see theirs",
  'Conversas privadas. Em grupos e servidores fica sempre ligada': 'Private chats. Always on in groups and servers',
  'Dados da mensagem': 'Message info', 'Novas mensagens': 'New messages', 'Marcar como lida': 'Mark as read', 'Marcar como não lida': 'Mark as unread', 'Responder em particular': 'Reply privately', 'Lembrar depois': 'Remind me later', 'Copiar imagem': 'Copy image', 'Atalhos do teclado': 'Keyboard shortcuts', 'Formatação': 'Formatting', 'Negrito': 'Bold', 'Itálico': 'Italic', 'Sublinhado': 'Underline', 'Riscado': 'Strikethrough', 'Código': 'Code', 'Citação': 'Quote', '**texto**': '**text**', '*texto*': '*text*', '__texto__': '__text__', '~~texto~~': '~~text~~', '`texto`': '`text`', '||texto||': '||text||', '> texto': '> text', 'Negrito · itálico · sublinhado': 'Bold · italic · underline', 'Início · Servidor · Mensagens': 'Home · Server · Messages', 'Conversa de cima · de baixo': 'Chat above · below', 'Próxima não lida': 'Next unread', 'Editar a última mensagem': 'Edit last message', 'Botão direito no Enviar': 'Right-click Send', 'Menu do item': 'Item menu', 'Fone': 'Headphones', 'Marcar tudo como lido': 'Mark all as read', 'Tudo marcado como lido.': 'All marked as read.', 'Nada para marcar.': 'Nothing to mark.', 'Silenciada': 'Muted', 'Copiar imagem (Ctrl+C)': 'Copy image (Ctrl+C)', 'Imagem copiada.': 'Image copied.', 'Enviar mais tarde': 'Send later', 'Agendadas': 'Scheduled', '30 minutos': '30 minutes', 'Escreva algo para enviar mais tarde': 'Type something to send later', 'Agendamento cancelado.': 'Scheduled message canceled.', 'Você não está mais nesse grupo.': "You're no longer in this group.", 'Só texto pode ser agendado.': 'Only text can be scheduled.', 'Enviar|Botão direito: enviar mais tarde': 'Send|Right-click: send later', 'Lembrar': 'Remind me', 'Amanhã às 9h': 'Tomorrow at 9 AM', '20 minutos': '20 minutes', '3 horas': '3 hours', '1 hora': '1 hour', 'Avisar quando ficar online': 'Notify when online', 'Até amanhã': 'Until tomorrow', 'Até eu mudar': 'Until I change it', 'Até eu reativar': 'Until I turn it back on', 'Silenciar servidor': 'Mute server', 'Reativar avisos': 'Unmute', 'Fixar conversa': 'Pin chat', 'Desafixar conversa': 'Unpin chat', 'Até 5 conversas fixadas.': 'Up to 5 pinned chats.', 'Enviada': 'Sent', 'Lida': 'Read', 'Lida por': 'Read by', 'Entregue a': 'Delivered to', 'Ainda não recebeu': 'Not delivered yet',
  'Prévia de links': 'Link previews', 'Título e imagem dos links. O site recebe seu IP': 'Link title and image. The site gets your IP', 'Chave do GIPHY': 'GIPHY key',
  'Arrastar para mudar o tamanho': 'Drag to resize', 'Foto, banner e nome de quem já esteve online, para aparecerem na lista de offline e nas conversas. Passou do limite, sai quem foi visto há mais tempo. 0 = sem limite.': 'Photo, banner and name of people who have been online, so they show in the offline list and in chats. Past the limit, whoever was seen longest ago is removed. 0 = no limit.',
  'Colar chave': 'Paste key', 'Armazenamento': 'Storage', 'Fotos guardadas': 'Saved photos', 'Perfis guardados': 'Saved profiles', 'Maiores': 'Largest', 'Tudo': 'All', 'Imagens': 'Images', 'Vídeos': 'Videos', 'Outros': 'Other', 'Limite de perfis guardados': 'Saved profiles limit', 'Nada guardado': 'Nothing saved', 'Apagar foto e banner': 'Delete photo and banner', 'Desconhecido': 'Unknown', 'Atualizações': 'Updates', 'Procurar atualizações': 'Check for updates',
  'A cada': 'Every', 'Versões experimentais': 'Experimental versions', 'Chegam antes e podem ter falhas.': 'Arrive earlier and may have bugs.', 'Procurar agora': 'Check now',
  'Versões': 'Versions', 'Notas de versão': 'Release notes', 'Voltar para outra versão': 'Go back to another version', 'Problemas': 'Problems', 'Relatório': 'Report',
  'Registros': 'Logs', 'Relatar um problema': 'Report a problem', 'Reparar e remover': 'Repair and remove', 'Reparar': 'Repair', 'Apagar meus dados': 'Delete my data',
  'Desinstalar': 'Uninstall', 'Desinstalar…': 'Uninstall…', 'Versão': 'Version', 'Projeto independente, sem ligação com a Radmin.': 'Independent project, not affiliated with Radmin.', 'Notas da versão': 'Release notes', 'Nenhuma versão.': 'No versions.', 'atual': 'current', 'Voz, chat e transmissão de tela direto entre os PCs, sem servidor central.': 'Voice, chat and screen sharing straight between PCs, with no central server.', 'Funciona com Radmin VPN, Tailscale, IPv6 ou IP público. Projeto independente, sem ligação com essas empresas.': 'Works with Radmin VPN, Tailscale, IPv6 or a public IP. Independent project, not affiliated with these companies.',
  'Conexão direta pela internet, sem Radmin. Exige IPv6 e troca de código.': 'Direct connection over the internet, no Radmin. Needs IPv6 and swapping codes.',
  'Envie para quem vai conectar por IPv6.': 'Send it to whoever will connect over IPv6.', 'O que fica guardado': 'What is kept',
  'Nome, cor e foto de quem já esteve online, usados na lista de offline e nas conversas. Acima do limite, sai quem foi visto há mais tempo.': 'Name, color and photo of people who were online, used in the offline list and chats. Over the limit, the least recently seen go first.',
  'Registro de auditoria': 'Audit log', 'Nenhuma alteração ainda': 'No changes yet', 'criou o canal': 'created the channel', 'renomeou o canal': 'renamed the channel',
  'excluiu o canal': 'deleted the channel', 'renomeou o servidor': 'renamed the server', 'tornou administrador': 'made admin', 'tirou o administrador de': 'removed admin from', 'para': 'to',
  'Configurações do servidor': 'Server settings', 'Servidor': 'Server', 'Visão geral': 'Overview', 'Nome, foto e membros': 'Name, photo and members',
  'Criar, renomear e excluir': 'Create, rename and delete', 'Permissões e membros': 'Permissions and members', 'Quem mudou o quê': 'Who changed what', 'Membros': 'Members',
  'Dono': 'Owner', 'Tocar na sala': 'Play in the room', 'Passar o controle': 'Pass control', 'Jogadores': 'Players', 'Teclado e mouse': 'Keyboard and mouse', 'Controle': 'Controller', 'Subir': 'Move up', 'Descer': 'Move down', 'Você': 'You', 'Baixar': 'Download', 'O controle precisa do driver ViGEmBus para funcionar.': 'The controller needs the ViGEmBus driver to work.', 'Tirar o controle de todos': 'Take back control from everyone', 'Limite de jogadores.': 'Player limit reached.', 'Ninguém na chamada.': 'No one in the call.', 'Tirar o controle': 'Take back control', 'Tirar': 'Take back', 'Jogar': 'Play', 'Parar de jogar': 'Stop playing', 'Prender o mouse': 'Lock mouse', 'Jogando. Ctrl+Alt+Q para sair.': 'Playing. Ctrl+Alt+Q to exit.', 'Link do YouTube ou SoundCloud': 'YouTube or SoundCloud link', 'Link do YouTube ou SoundCloud.': 'YouTube or SoundCloud link.', 'Parar': 'Stop', 'Vídeo': 'Video', 'Só áudio': 'Audio only', 'Volume': 'Volume', 'Nada tocando.': 'Nothing playing.', 'Fila cheia.': 'Queue is full.', 'Tirar da fila': 'Remove from queue', 'Tocar agora': 'Play now', 'Já está na fila.': 'Already in the queue.', 'Usar': 'Use', 'IP público': 'Public IP', 'Sem IP público.': 'No public IP.', 'sem IP público': 'no public IP', 'Só IPv6 / IP público|Conexão direta pela internet, sem VPN. Basta o código de uma pessoa do grupo. IP público precisa de IP fixo ou público (com CGNAT não funciona).': 'IPv6 only / Public IP|Direct connection over the internet, no VPN. One person\'s code is enough for the whole group. Public IP needs a fixed or public IP (does not work behind CGNAT).', 'Seu código|Envie para quem vai conectar sem VPN.': 'Your code|Send it to whoever will connect without a VPN.', 'Radmin VPN': 'Radmin VPN', 'Conectando…': 'Connecting…', 'Tailscale não está conectado.': 'Tailscale is not connected.', 'Conecte o Tailscale': 'Connect Tailscale', 'Seu IP Tailscale': 'Your Tailscale IP', 'não instalado': 'not installed', 'entre na sua conta': 'sign in', 'desligado': 'off', 'Mostrar atividade': 'Show activity', 'Jogo aberto e música do Spotify': 'Open game and Spotify music', 'Jogando': 'Playing', 'Coleção de jogos': 'Game collection', 'Jogando agora': 'Playing now', 'Dono de servidor': 'Server owner', 'Dono do servidor': 'Server owner', 'Testa versões experimentais': 'Tests experimental versions', 'Colecionador: 5 jogos ou mais': 'Collector: 5 or more games', 'menos de 1 h': 'under 1 h', 'Ninguém com este código': 'Nobody with this code', 'Confira o código e a VPN de cada um': 'Check everyone\'s code and VPN', 'Todos precisam do mesmo código e da mesma rede (Radmin ou Tailscale)': 'Everyone needs the same code and the same network (Radmin or Tailscale)', 'Código do grupo': 'Group code', 'Sem código': 'No code', 'Gerar': 'Generate', 'Código do grupo|Só quem tem o mesmo código aparece e conecta. Todos do grupo precisam usar o mesmo.': 'Group code|Only people with the same code show up and connect. Everyone in the group needs the same one.', 'Adicionar pelo @nome de usuário': 'Add by @username', 'Nenhum amigo ainda': 'No friends yet', 'Ninguém online com esse nome de usuário.': 'Nobody online with that username.', 'Vocês já são amigos.': 'You are already friends.', 'Cancelar pedido de amizade': 'Cancel friend request', 'Adicionar amigo': 'Add friend', 'Aceitar amizade': 'Accept friend request', 'Pedido enviado': 'Request sent', 'Pedido enviado.': 'Request sent.', 'Amigos': 'Friends', 'Aceitar': 'Accept', 'Desfazer amizade': 'Remove friend', 'Desfazer amizade?': 'Remove friend?', 'Desfazer': 'Remove', 'Pedidos de amizade': 'Friend requests', '1 amigo em comum': '1 mutual friend', 'Só dá para adicionar quem está online.': 'You can only add people who are online.', 'Só dá para aceitar com a pessoa online.': 'You can only accept while they are online.', 'Banner na lista': 'Banner in the list', 'Seu banner atrás do nome na lista de online': 'Your banner behind your name in the online list', '1 servidor em comum': '1 mutual server', 'servidores em comum': 'mutual servers', 'Conversar com': 'Message', 'Grade': 'Grid', 'Destaque': 'Spotlight', 'Lado a lado': 'Side by side', 'Organizar': 'Layout', 'Mídias': 'Media', 'Nenhuma foto ou vídeo': 'No photos or videos', 'Noite': 'Night', 'Grafite': 'Graphite', 'Oceano': 'Ocean', 'Floresta': 'Forest', 'Ameixa': 'Plum', 'Vinho': 'Wine', 'Areia': 'Sand', 'Névoa': 'Mist', 'Você cutucou': 'You nudged', 'Te cutucou': 'Nudged you', 'Só o áudio': 'Audio only', 'Imagem e som': 'Picture and sound', 'Sem imagem': 'No picture', 'Todo o som do PC': 'All PC sound', 'Som do PC': 'PC sound', 'Transmitindo': 'Streaming', 'Versões no grupo': 'Versions in the group', 'Mais nova': 'Newest', 'Antiga': 'Old', 'Desconhecida': 'Unknown', 'Excluir servidor': 'Delete server', 'Servidor excluído.': 'Server deleted.', 'Some para todos, com os canais e as conversas. Não dá para desfazer.': 'Removed for everyone, with its channels and chats. This cannot be undone.', 'Expulsar do servidor': 'Kick from server', 'Tirar da lista de todos': 'Remove for everyone', 'Remover da minha lista': 'Remove from my list', 'Some da lista de todos e não entra mais nas salas.': 'Removed from everyone\'s list and cannot join the rooms.', 'Some para todos. Volta se aparecer online de novo.': 'Removed for everyone. Comes back if they show up online again.', 'Banir do servidor': 'Ban from server', 'Expulsar': 'Kick', 'Banir': 'Ban', 'Desbanir': 'Unban', 'Expulsar e banir': 'Kick and ban', 'Não consegue entrar de novo, nem com convite.': 'They cannot join again, even with an invite.', 'Consegue voltar com um convite novo.': 'They can come back with a new invite.', 'expulsou': 'kicked', 'moveu': 'moved', 'tirou': 'removed', 'da sala': 'from the room', 'adicionou o emoji': 'added the emoji', 'removeu um emoji': 'removed an emoji', 'adicionou o som': 'added the sound', 'removeu um som': 'removed a sound', 'fez uma alteração': 'made a change', 'Baixe o arquivo antes de encaminhar.': 'Download the file before forwarding.', 'Na lista de online': 'In the online list', 'baniu': 'banned', 'desbaniu': 'unbanned', 'excluiu o servidor': 'deleted the server', 'Criar servidor': 'Create server', 'Criar': 'Create', 'Entrar com convite': 'Join with invite', 'Convidar': 'Invite', 'Convite': 'Invite', 'Copiar convite': 'Copy invite', 'Convite copiado.': 'Invite copied.', 'Convite inválido.': 'Invalid invite.', 'Sair do servidor': 'Leave server', 'Para voltar, precisa de outro convite.': 'You will need another invite to come back.', 'Criar ou entrar num servidor': 'Create or join a server', 'Criado em': 'Created on', 'Em breve': 'Coming soon', 'Meu IP': 'My IP', 'criou o servidor': 'created the server', 'mudou a rede para': 'changed the network to', 'Ninguém online': 'Nobody online', 'Mudar apelido': 'Change nickname', 'Apelido no servidor': 'Server nickname', 'Mudar apelidos': 'Manage nicknames', 'mudou o apelido de': 'changed the nickname of', 'tirou o apelido de': 'removed the nickname of', 'subiu o cargo': 'moved up the role', 'Subir': 'Move up', 'Cargo mais alto manda nos de baixo': 'Higher roles manage lower ones', 'IPv6 da internet': 'Internet IPv6', 'Nenhum canal': 'No channels', 'Novo cargo': 'New role', 'Moderador': 'Moderator', 'Nome do cargo': 'Role name', 'Excluir cargo': 'Delete role',
  'Adicionar': 'Add', 'Todo mundo já tem': 'Everyone has it', 'Ninguém': 'Nobody', 'Crie um cargo para dar permissões': 'Create a role to grant permissions', 'Nenhum cargo': 'No roles',
  'Cargos': 'Roles', 'Gerenciar canais': 'Manage channels', 'Editar o servidor': 'Edit server', 'Mover e tirar da sala': 'Move and remove from rooms', 'Ver o registro de auditoria': 'View audit log',
  'Quem tem esse cargo perde as permissões dele.': 'Everyone with this role loses its permissions.', 'trocou a foto do servidor': 'changed the server photo', 'criou o cargo': 'created the role',
  'excluiu o cargo': 'deleted the role', 'editou o cargo': 'edited the role', 'deu o cargo': 'gave the role', 'tirou o cargo': 'removed the role', 'de': 'from', 'Arquivos': 'Files',
  'Fotos de perfil': 'Profile photos', 'neste PC': 'on this PC', 'Apagar recebidos': 'Delete received', 'As mensagens continuam': 'Messages stay',
  'O arquivo baixa de novo de quem ainda tiver. Os que você mandou ficam.': 'Files download again from whoever still has them. The ones you sent stay.',
  'Apagar os arquivos recebidos?': 'Delete received files?', 'As mensagens continuam.': 'Messages stay.', 'Editar': 'Edit',
  'Licenças': 'Licenses', 'Versão do app': 'App version', 'Idioma': 'Language', 'Português (Brasil)': 'Português (Brasil)', 'English': 'English',
  'Não atualiza sozinha depois (chave antiga) e apaga mensagens antigas': "Won't update by itself later (old key) and deletes old messages",
  'Guarda só as últimas 500 mensagens de cada conversa': 'Keeps only the last 500 messages of each chat', 'Instalar': 'Install',
  'O app reinicia. Seu perfil continua.': 'The app restarts. Your profile stays.', 'Não foi possível instalar a atualização.': 'Could not install the update.',
  'Relatório copiado.': 'Report copied.', 'Não foi possível copiar.': 'Could not copy.', 'Código copiado.': 'Code copied.', 'Chave inválida.': 'Invalid key.',
  'Chave do GIPHY salva.': 'GIPHY key saved.', 'Chave do GIPHY removida.': 'GIPHY key removed.', 'Não foi possível mudar essa opção.': 'Could not change this option.',
  'Sem conexão com o GitHub.': 'No connection to GitHub.', 'Reparar o RVC!?': 'Repair RVC!?', 'Apagar seus dados?': 'Delete your data?',
  'Nome, foto e configurações. O app reinicia na configuração inicial.': 'Name, photo and settings. The app restarts at the initial setup.',
  'Não foi possível apagar.': 'Could not delete.', 'Desinstalar o RVC!?': 'Uninstall RVC!?', 'Versão mais recente instalada.': 'Latest version installed.',
  'Melhorias e correções.': 'Improvements and fixes.', 'Atualizado': 'Updated', 'Melhorias disponíveis': 'Improvements available', 'Atualizando: você sai da sala por alguns segundos.': 'Updating: you leave the room for a few seconds.',
  'A atualização falhou. Tente de novo mais tarde.': 'The update failed. Try again later.', 'Sobre o RVC!': 'About RVC!', 'Mostrar o grupo': 'Show the group',
  'Cidade não encontrada': 'City not found', 'Céu limpo': 'Clear sky', 'Poucas nuvens': 'Few clouds', 'Nublado': 'Cloudy', 'Neblina': 'Fog', 'Trovoada': 'Thunderstorm',
  'Neve': 'Snow', 'Garoa': 'Drizzle', 'Chuva': 'Rain', 'Saudação': 'Greeting', 'Boa noite': 'Good evening', 'Bom dia': 'Good morning', 'Boa tarde': 'Good afternoon',
  'Mensagens novas': 'New messages', 'Quem chegou': 'Who arrived', 'Off': 'Off', 'Nativa': 'Native', 'Entrar e sair da sala': 'Join and leave room',
  'Online e offline': 'Online and offline', 'Microfone e áudio': 'Microphone and audio', 'Transmissão': 'Streaming', 'Chamadas': 'Calls', 'Cutucadas': 'Nudges',
  'Digitação': 'Typing', 'Num': 'Num', 'Espaço': 'Space', 'Ctrl dir.': 'Right Ctrl', 'Botão do meio': 'Middle button', 'Aperte a tecla': 'Press the key',
  'Ctrl, Alt ou Shift + tecla': 'Ctrl, Alt or Shift + key', 'Aperte o atalho': 'Press the shortcut', 'Use Ctrl, Alt ou Shift junto': 'Use Ctrl, Alt or Shift with it',
  // grupo, salas e canais
  'Editar o grupo': 'Edit group', 'Editar grupo': 'Edit group', 'Criar canal': 'Create channel', 'Novo canal': 'New channel', 'Nome do canal': 'Channel name',
  'Criar e entrar': 'Create and join', 'Renomear sala': 'Rename room', 'Renomear': 'Rename', 'Excluir canal': 'Delete channel', 'Canal excluído': 'Channel deleted',
  'Some para todos, com a conversa e os arquivos.': 'Gone for everyone, with its chat and files.', 'Falha ao assinar. Tente de novo.': 'Signing failed. Try again.', 'Some depois de': 'Fades after', 'Tom': 'Shade', 'Opacidade': 'Opacity', 'Mais escuro': 'Darker', 'Normal': 'Normal', 'Mais claro': 'Lighter', 'Lápis': 'Pencil', 'Desenhar|Botão direito: opções': 'Draw|Right-click: options', 'Parar de desenhar|Botão direito: opções': 'Stop drawing|Right-click: options', 'Fixar na barra': 'Pin to bar', 'Desafixar da barra': 'Unpin from bar', 'Atualizar agora': 'Update now', 'Limite de banidos atingido.': 'Ban limit reached.', 'Limite de apelidos atingido.': 'Nickname limit reached.', 'Falha ao salvar. Tente de novo.': 'Saving failed. Try again.',
  'Nome do grupo': 'Group name', 'Ex.: Servidor top': 'E.g.: Best server', 'Nome da sala': 'Room name', 'Ex.: Minecraft': 'E.g.: Minecraft', 'Novo grupo': 'New group',
  'Criar e entrar em outros servidores: em breve': 'Create and join other servers: coming soon', 'Criar ou entrar num servidor': 'Create or join a server',
  'Sair da sala': 'Leave room', 'Entrar na sala': 'Join room', 'Mover para': 'Move to', 'Tirar da sala': 'Remove from room', 'Silenciar só para mim': 'Mute for me only',
  'Silenciado só para você': 'Muted for you only', 'Volume desta pessoa': "This person's volume", 'Só você na sala.': "You're alone in the room.",
  'Salas com gente': 'Active rooms', 'Nenhuma sala com gente': 'No active rooms', 'Ninguém online': 'Nobody online', 'Ninguém do grupo está online.': 'Nobody from the group is online.',
  'Sem sinal do grupo. Confira o Radmin VPN.': 'No signal from the group. Check Radmin VPN.', 'Sem sinal do grupo.': 'No signal from the group.', 'Conectado de novo.': 'Connected again.',
  'Conecte o Radmin VPN': 'Connect Radmin VPN', 'Radmin conectado.': 'Radmin connected.', 'Radmin VPN não está conectado.': 'Radmin VPN is not connected.',
  'Sem IPv6 da internet': 'No internet IPv6', 'Sem IPv6 da internet.': 'No internet IPv6.', 'Ir para sala, pessoa ou conversa': 'Go to room, person or chat',
  'Arraste para ajustar · dois cliques restaura': 'Drag to resize · double-click resets', 'Mostrar o meio': 'Show middle', 'Recolher o meio': 'Collapse middle',
  'Estável': 'Stable', 'Congestionado': 'Congested', 'Sua internet está congestionada. Pausar downloads ajuda.': 'Your internet is congested. Pausing downloads helps.', 'Ruim': 'Poor', 'Oscilando': 'Unstable', 'Microfone desligado': 'Microphone off', 'Não está ouvindo': 'Deafened', 'Chamada privada': 'Private call',
  'Recusar': 'Decline', 'Atender': 'Answer', 'Chamada com': 'Call with',
  // conversa
  'Conversa': 'Chat', 'Mensagem': 'Message', 'Limpar conversa': 'Clear chat', 'Limpar a conversa?': 'Clear the chat?', 'Apaga só neste PC.': 'Only deletes on this PC.',
  'Limpar': 'Clear', 'Remover da lista': 'Remove from list', 'Avisar mensagens': 'Notify messages', 'Silenciar mensagens': 'Mute messages', 'Cutucar': 'Nudge',
  'Cutucada': 'Nudge', 'Te cutucou!': 'Nudged you!', 'Espere um pouco para cutucar de novo.': 'Wait a bit to nudge again.', 'Enviar chave do GIF': 'Send GIF key',
  'Enquete:': 'Poll:', 'Evento:': 'Event:', 'Figurinha': 'Sticker', 'Figurinhas': 'Stickers', 'Áudio': 'Audio', 'Tela': 'Screen', 'Imagem': 'Image', 'Enquete': 'Poll', 'Evento': 'Event',
  'Eventos': 'Events', 'Apagar a mensagem?': 'Delete the message?', 'Ela será apagada para todos.': 'It will be deleted for everyone.', 'Mensagem apagada': 'Message deleted',
  'Você: Mensagem apagada': 'You: Message deleted', 'Reação': 'Reaction', 'Mensagem encaminhada.': 'Message forwarded.', 'Encaminhar para': 'Forward to',
  'Respondendo a': 'Replying to', 'Editar imagem': 'Edit image', 'Essa mensagem não está mais no histórico.': 'This message is no longer in the history.',
  'Mais emojis': 'More emojis', 'Nova mensagem': 'New message', 'Esconder as conversas': 'Hide chats', 'Mostrar as conversas': 'Show chats', 'Chamada': 'Call',
  'Chamada ·': 'Call ·', 'Chamada perdida': 'Missed call', 'Não atendeu': 'No answer', 'Chamada recusada': 'Call declined', 'Chat ao lado': 'Chat on the side',
  'Chat embaixo': 'Chat below', 'Anexar arquivo': 'Attach file', 'Gravar áudio': 'Record audio', 'Enviar': 'Send', 'Mensagens recentes': 'Recent messages',
  'Fixadas': 'Pinned', 'Fixada': 'Pinned', 'Files': 'Files', 'Documento': 'Document', 'Fotos e vídeos': 'Photos and videos', 'Clique para votar': 'Click to vote',
  'Vou': 'Going', 'Talvez': 'Maybe', 'Não vou': 'Not going', 'Pergunta': 'Question', 'Opção': 'Option', 'Escreva pelo menos duas opções.': 'Write at least two options.',
  'Nome do evento': 'Event name', 'Falta o nome ou a data.': 'Missing name or date.', 'Nenhuma mensagem': 'No messages', 'Encaminhada': 'Forwarded', 'Reagir': 'React',
  'Responder': 'Reply', 'Encaminhar': 'Forward', 'Desafixar': 'Unpin', 'Fixar': 'Pin', 'Copiar texto': 'Copy text', 'Apagar para todos': 'Delete for everyone',
  'Apagar para mim': 'Delete for me', 'Visto': 'Seen', 'Entregue': 'Delivered', 'Não chegou': 'Not delivered', 'Visto:': 'Seen:', 'Entregue:': 'Delivered:',
  'Não recebeu:': 'Not received:', 'Reenviar': 'Resend', 'Não enviada': 'Not sent', 'Assistir': 'Watch', 'Diminuir': 'Zoom out', 'Aumentar': 'Zoom in',
  'Tamanho real': 'Actual size', 'Salvar em Downloads': 'Save to Downloads', 'Abrir no Windows': 'Open in Windows', 'Salvar nas figurinhas': 'Save to stickers',
  'Tocar': 'Play', 'Velocidade': 'Speed', 'Pausar': 'Pause', 'Ninguém com o arquivo online': 'Nobody with the file is online',
  'Arquivo grande demais (máximo 200 MB).': 'File too large (200 MB max).', 'Não foi possível enviar o arquivo.': 'Could not send the file.',
  'Não foi possível usar o microfone.': 'Could not use the microphone.', 'Enviar áudio': 'Send audio', 'As mensagens ficam só neste PC.': 'Messages stay only on this PC.',
  'Sair do grupo': 'Leave group', 'Girar': 'Rotate', 'Espelhar': 'Mirror', 'Tirar fundo': 'Remove background', 'Rostos': 'Faces', 'Gestos': 'Gestures',
  'Corações e símbolos': 'Hearts and symbols', 'Animais e natureza': 'Animals and nature', 'Comida': 'Food', 'Atividades': 'Activities', 'Objetos e lugares': 'Objects and places',
  'Buscar emoji': 'Search emoji', 'Recentes': 'Recent', 'Nenhum recente': 'Nothing recent', 'Resultados': 'Results', 'Nenhum emoji': 'No emoji', 'Emojis': 'Emojis',
  'Nova figurinha': 'New sticker', 'Crie uma a partir de uma imagem do PC.': 'Make one from an image on your PC.', 'Não foi possível criar a figurinha.': 'Could not create the sticker.',
  'Essa figurinha já está salva.': 'This sticker is already saved.', 'Figurinha salva.': 'Sticker saved.', 'Buscar GIFs': 'Search GIFs', 'Sem chave do GIPHY.': 'No GIPHY key.',
  'Sem conexão com o GIPHY.': 'No connection to GIPHY.', 'Não foi possível enviar o GIF.': 'Could not send the GIF.', 'Preparando o GIF…': 'Preparing the GIF…',
  'Não lidas': 'Unread', 'Chegaram': 'Arrived', 'Nenhuma conversa': 'No chats',
  // voz, live e câmera
  'Trocar tela': 'Change screen', 'Qualidade': 'Quality', 'Quadros por segundo': 'Frames per second', 'Som da tela': 'Screen audio',
  '(só ao transmitir a tela inteira)': '(only when streaming the whole screen)', 'O Windows captura': 'Windows captures',
  'o som do PC, incluindo a voz da chamada (eco). Use fone.': "the PC's audio, including the call's voices (echo). Use headphones.", 'Compartilhar tela': 'Share screen',
  'Transmitir': 'Stream', 'Telas': 'Screens', 'Janelas': 'Windows', 'Transmitir tela': 'Share screen', 'Parar a live': 'Stop stream', 'Parar transmissão': 'Stop streaming',
  'Ao vivo': 'Live', 'Ninguém ao vivo': 'Nobody live', 'Microfone sem som': 'Microphone silent', 'Sem microfone (clique para tentar de novo)': 'No microphone (click to retry)',
  'Ligar microfone': 'Unmute microphone', 'Silenciar microfone': 'Mute microphone', 'Ativar áudio': 'Undeafen', 'Silenciar áudio': 'Deafen', 'Som da janela': 'Window audio',
  'Assistindo': 'Watching', 'Ninguém assistindo': 'Nobody watching', 'Upload': 'Upload', 'Abrindo o microfone…': 'Opening the microphone…', 'O microfone não abriu.': "The microphone didn't open.",
  'Veja em Windows → Privacidade → Microfone.': 'Check Windows → Privacy → Microphone.', 'Microfone sem som.': 'Microphone is silent.',
  'Verifique se está mudo ou escolha outro.': "Check if it's muted or pick another.", 'Ouvindo você.': 'Hearing you.', 'Fale alguma coisa…': 'Say something…',
  'O microfone não abriu. Verifique em Windows → Privacidade → Microfone.': "The microphone didn't open. Check Windows → Privacy → Microphone.",
  'Microfone sem som. Verifique se está mudo ou escolha outro.': "Microphone is silent. Check if it's muted or pick another.",
  'Não foi possível abrir o microfone.': 'Could not open the microphone.', 'Microfone bloqueado pelo Windows. Libere em Configurações › Privacidade › Microfone.': 'Microphone blocked by Windows. Allow it in Settings › Privacy › Microphone.',
  'Microfone indisponível. Entrando só para ouvir.': 'Microphone unavailable. Joining to listen only.', 'Nenhuma câmera encontrada': 'No camera found',
  'Nenhuma câmera encontrada.': 'No camera found.', 'Câmera bloqueada pelo Windows (Configurações › Privacidade › Câmera)': 'Camera blocked by Windows (Settings › Privacy › Camera)',
  'Desligar a câmera': 'Turn off camera', 'Ligar a câmera': 'Turn on camera', 'Voltar ao normal': 'Back to normal', 'Destacar aqui': 'Focus here', 'Janela flutuante': 'Floating window',
  'Abrir em outra janela': 'Open in another window', 'Não foi possível abrir a janela flutuante.': 'Could not open the floating window.', 'Sair da live': 'Leave stream',
  'Tela cheia': 'Full screen', 'Sua live': 'Your stream', 'Não foi possível abrir a janela.': 'Could not open the window.', 'Voltar a ver': 'Watch again',
  'Trazer de volta': 'Bring back', 'Este PC não tem o codec': "This PC doesn't have the codec", 'Não foi possível capturar a tela.': 'Could not capture the screen.',
  'Não foi possível listar as telas.': 'Could not list the screens.', 'Não foi possível transmitir pela placa de vídeo.': 'Could not stream with the graphics card.',
  'Usando o modo do navegador para transmitir.': 'Using browser mode to stream.', 'Não foi possível capturar o som.': 'Could not capture the audio.', 'Ativar som': 'Unmute',
  'Silenciar': 'Mute', 'Volume do som da transmissão': 'Stream audio volume', 'Captura': 'Capture', 'Placa de vídeo': 'Graphics card', 'Quadros descartados': 'Dropped frames',
  'Enviando': 'Sending', 'Codificador': 'Encoder', 'Limite': 'Limit', 'Você (prévia)': 'You (preview)', 'A janela da live fechou.': 'The stream window closed.', 'A live parou.': 'The stream stopped.',
  // avisos do sistema
  'O RVC! fechou sozinho': 'RVC! closed unexpectedly', 'Envie o relatório para correção.': 'Send the report so it can be fixed.', 'Copiar relatório': 'Copy report', 'Relatar': 'Report',
  'Erro ao iniciar o RVC!. Feche e abra de novo.': 'Error starting RVC!. Close and open it again.', 'O RVC! foi minimizado': 'RVC! was minimized',
  'Minimizado na bandeja. Para fechar, use o botão direito no ícone.': 'Minimized to the tray. To close it, right-click the icon.',
  // 1.3.1
  'Em uso': 'In use', 'Enviar chave no chat': 'Send key in chat', 'Chave do GIF': 'GIF key', 'Atalhos': 'Shortcuts', 'Ensurdecer': 'Deafen',
  'Mutar e desmutar': 'Mute and unmute', 'Mostrar': 'Show', 'Mostrar código': 'Show code', 'Esconder código': 'Hide code',
  'Funcionam com o jogo em foco': 'Work while a game has focus', 'Deixe o que está transmitindo na frente para o controle funcionar.': 'Keep what you are streaming in front for control to work.',
  'Sem sinal': 'No signal', 'Configurar': 'Set up', 'Relógio e clima': 'Clock and weather', 'Arraste para ajustar': 'Drag to resize',
  'Imagem na lista': 'Image in the list', 'Imagem atrás do seu nome na lista de online': 'Image behind your name in the online list', 'Outra imagem': 'Other image', 'Trocar imagem': 'Change image',
  'Usar o banner': 'Use the banner', 'Sem imagem, usa o banner': 'Without an image, the banner is used', 'GIF grande demais: a imagem fica estática.': 'GIF too large: the image will be static.',
  'Os 4 primeiros aparecem no perfil': 'The first 4 show on your profile', 'Tirar da coleção': 'Remove from collection', 'Mostrar de novo': 'Show again', 'Organizar coleção': 'Organize collection', 'Pôr outro jogo': 'Add another game', 'Pôr na estante': 'Add to shelf',
  'Voltar ao vivo': 'Back to live', 'Pausado': 'Paused', 'Posição': 'Position', 'Twitch': 'Twitch', 'Kick': 'Kick',
  'Link do YouTube, SoundCloud, Twitch ou Kick': 'YouTube, SoundCloud, Twitch or Kick link', 'Link do YouTube, SoundCloud, Twitch ou Kick.': 'YouTube, SoundCloud, Twitch or Kick link.',
  'Carregando prévia…': 'Loading preview…', 'Sem prévia': 'No preview', 'Parar a live': 'Stop stream',
  'Criou este servidor': 'Created this server', 'Fundador': 'Founder', 'No grupo desde o começo do RVC!': 'In the group since RVC! began', 'Desde o começo do RVC!': 'Here since RVC! began',
  'Recruta': 'Recruit', 'Cabo': 'Corporal', 'Sargento': 'Sergeant', 'Tenente': 'Lieutenant', 'Veterano': 'Veteran', 'Lenda': 'Legend', 'Experimental': 'Experimental',   'Veterano bronze': 'Bronze veteran', 'Veterano prata': 'Silver veteran', 'Veterano ouro': 'Gold veteran', 'Streamer bronze': 'Bronze streamer', 'Streamer prata': 'Silver streamer', 'Streamer ouro': 'Gold streamer',
  'No grupo há 1 mês': 'In the group for 1 month', 'No grupo há 1 ano': 'In the group for 1 year', 'Tester': 'Tester', 'Colecionador': 'Collector', 'Patentes': 'Ranks', 'Streamer': 'Streamer', 'Colecionador bronze': 'Bronze collector', 'Colecionador prata': 'Silver collector', 'Colecionador ouro': 'Gold collector', '5 jogos ou mais na coleção': '5 or more games in the collection',
  'Só para você': 'Just for you', 'Remover emoji': 'Remove emoji', 'Remover som': 'Remove sound', 'Ouvir só para mim': 'Preview for me', 'Adicionar emoji': 'Add emoji', 'Nome do emoji': 'Emoji name',
  'Nome do som': 'Sound name', 'Novo emoji': 'New emoji', 'Saída': 'Output', 'Código de um amigo': "A friend's code", 'Fone ou caixa': 'Headphones or speakers',
  'Entre numa chamada para tocar.': 'Join a call to play.', 'Som ainda não chegou.': 'Sound not downloaded yet.', 'Som grande demais (máximo 1 MB).': 'Sound too large (1 MB max).',
  'Use MP3, OGG, WAV, M4A ou WEBM.': 'Use MP3, OGG, WAV, M4A or WEBM.', 'Não foi possível abrir o som.': "Couldn't open the sound.", 'Som longo demais (máximo 8 s).': 'Sound too long (8 s max).',
  'Não foi possível adicionar o som.': "Couldn't add the sound.", 'Não foi possível adicionar o emoji.': "Couldn't add the emoji.", 'Emoji grande demais (máximo 256 KB).': 'Emoji too large (256 KB max).',
  'Imagem grande demais.': 'Image too large.', 'De 2 a 24 letras, números ou _': '2 to 24 letters, numbers or _', 'Já existe um emoji com esse nome': 'An emoji with this name already exists',
  'Volume dos sons': 'Sounds volume', 'IPv6 conectado.': 'IPv6 connected.', 'IP público conectado.': 'Public IP connected.', 'Tailscale conectado.': 'Tailscale connected.',
  'Dispositivos': 'Devices', 'horas': 'hours', 'todo': 'all', 'Buscar salas, pessoas e mensagens': 'Search rooms, people and messages', 'baixando…': 'downloading…',
  'Copiado': 'Copied', 'Sem conexão': 'No connection', 'procurando…': 'searching…', 'conectado': 'connected', 'não conectado': 'not connected', 'enviado por você': 'sent by you',
  'ninguém online': 'nobody online', 'sem conexão': 'offline', 'começou': 'started', 'você': 'you', 'microfone sem som': 'mic is silent', 'conectando…': 'connecting…',
  'reconectando…': 'reconnecting…', 'não chega som': 'no audio coming through', 'em chamada': 'in a call', 'em chamada com você': 'in a call with you',
  'há mais de um ano': 'over a year ago', 'Shift dir.': 'Right Shift', 'Já é a tecla de falar': 'Already the talk key',
};
// textos com partes que mudam (nome, número, hora...): a parte do meio é traduzida também, se der
const unidadeEn = (n, u) => `${n} ${{ dia: 'day', dias: 'days', 'mês': 'month', meses: 'months', ano: 'year', anos: 'years' }[u] || u}`;
const PATENTE_EN = { Recruta: 'Recruit', Cabo: 'Corporal', Sargento: 'Sergeant', Tenente: 'Lieutenant', Veterano: 'Veteran', Lenda: 'Legend' };
const EN_PADROES = [
  [/^Buscar em (.+)$/, 'Search $1'], [/^Você e (.+) agora são amigos\.$/, 'You and $1 are now friends.'], [/^(.+) deixa de ser seu amigo\.$/, '$1 will no longer be your friend.'],
  [/^(.+) quer ser seu amigo\.$/, '$1 wants to be your friend.'], [/^(.+) aceitou seu pedido de amizade\.$/, '$1 accepted your friend request.'],
  [/^(\d[\w.-]*) disponível$/, '$1 available'], [/^@(\S+) já pertence a outro usuário\.?$/, '@$1 already belongs to another user'], [/^Opção (\d+)$/, 'Option $1'],
  [/^Chave do GIF de (.+) em uso\.$/, "Using $1's GIF key."], [/^começa em (\d+) min$/, 'starts in $1 min'], [/^(.+) não atendeu$/, "$1 didn't answer"],
  [/^(.+) está ocupado$/, '$1 is busy'], [/^(.+) recusou$/, '$1 declined'], [/^(\d+) qps$/, '$1 fps'], [/^Trocar para (.+)$/, 'Switch to $1'], [/^(.+) desligou\.$/, '$1 hung up.'],
  [/^(\d+) (dias?|mês|meses|anos?) de RVC!(?: · (\S+) em (\d+) (dias?|mês|meses|anos?))?$/, (_, n, u, p, n2, u2) => `${unidadeEn(n, u)} on RVC!` + (p ? ` · ${PATENTE_EN[p] || p} in ${unidadeEn(n2, u2)}` : '')],
  [/^Nova patente: (\S+)$/, (_, p) => `New rank: ${PATENTE_EN[p] || p}`],
  [/^(.{1,40}) ficou online\.$/, '$1 is online.'],
  [/^Vai às (\d{1,2}:\d{2}(?: [AP]M)?)\.$/, 'Sends at $1.'], [/^Lembrete às (\d{1,2}:\d{2}(?: [AP]M)?)\.$/, 'Reminder at $1.'], [/^Lembrete: ([\s\S]{0,90})$/, 'Reminder: $1'],
  [/^Até (\d{1,2}:\d{2}(?: ?[AP]M)?)$/, 'Until $1'], [/^(\d+) (minutos|horas?)$/, (_, n, u) => `${n} ${u === 'minutos' ? 'minutes' : +n === 1 ? 'hour' : 'hours'}`],
  [/^Lida (Ontem )?([\d/: ]+(?:AM|PM)?)$/, (_, o, h) => `Read ${o ? 'yesterday ' : ''}${h}`], [/^Entregue (Ontem )?([\d/: ]+(?:AM|PM)?)$/, (_, o, h) => `Delivered ${o ? 'yesterday ' : ''}${h}`], [/^Ontem ([\d:]+(?: ?[AP]M)?)$/, 'Yesterday $1'],
  [/^Versões no (.+)$/, 'Versions in $1'], [/^(\d+) jogos$/, '$1 games'], [/^(\d+) (dias?|mês|meses|anos?)$/, (_, n, u) => unidadeEn(n, u)],
  [/^Você entrou no (.+)\. Conexão: Automático\.$/, 'You joined $1. Connection: Automatic.'], [/^(\d+) horas ao vivo$/, '$1 hours live'], [/^(\d+) jogos na coleção$/, '$1 games in the collection'], [/^No grupo há (\d+) meses$/, 'In the group for $1 months'], [/^No grupo há (\d+) anos$/, 'In the group for $1 years'],
  [/^Entrar no (.+)$/, 'Join $1'], [/^Você cutucou (.+) · (.+) às (.+)$/, 'You nudged $1 · $2 at $3'], [/^(.+) te cutucou · (.+) às (.+)$/, '$1 nudged you · $2 at $3'], [/^(\d+) · (\d+) online$/, '$1 · $2 online'], [/^Expulsar (.+)\?$/, 'Kick $1?'], [/^Banir (.+)\?$/, 'Ban $1?'], [/^Banidos · (\d+)$/, 'Banned · $1'], [/^O (.+) foi excluído\.$/, '$1 was deleted.'], [/^Você foi banido do (.+)\.$/, 'You were banned from $1.'], [/^Você foi expulso do (.+)\.$/, 'You were kicked from $1.'], [/^Você entrou no (.+)\.$/, 'You joined $1.'], [/^Sair do (.+)\?$/, 'Leave $1?'], [/^No máximo (\d+) servidores\.$/, 'Up to $1 servers.'], [/^(\d+) membros$/, '$1 members'], [/^O dono \((.+)\) pode tudo\.$/, 'The owner ($1) can do everything.'], [/^Cargo (\d+)$/, 'Role $1'], [/^(.+) liberados\.$/, '$1 freed.'], [/^Tirar (.+)$/, (_, a) => 'Remove ' + (traduzirMiolo(a) ?? a)], [/^Pacote de (.+)$/, (_, a) => (traduzirMiolo(a) ?? a) + ' pack'], [/^Volume de (.+)$/, "$1's volume"], [/^(.+) tirou você da sala\.$/, '$1 removed you from the room.'],
  [/^(.+) moveu você para (.+)\.$/, '$1 moved you to $2.'], [/^Atualizar para a (.+)$/, 'Update to $1'], [/^Conversar com (.+)$/, 'Message $1'], [/^Você: (.+)$/, 'You: $1'], [/^Você, (.+)$/, 'You, $1'], [/^Versão (\S+)$/, 'Version $1'],
  [/^Conectando à live de (.+)$/, 'Connecting to $1\'s stream'], [/^Atualização obrigatória \((\S+)\) em (\d+) s$/, 'Required update ($1) in $2 s'], [/^Atualização obrigatória \((\S+)\): instala quando você sair da chamada$/, 'Required update ($1): installs when you leave the call'], [/^Baixando a (\S+)…$/, 'Downloading $1…'],
  [/^RVC! (\S+) disponível$/, 'RVC! $1 available'], [/^Melhorias na (\S+)$/, 'Improvements in $1'], [/^Melhorias na (\S+) · verificado às (.+)$/, 'Improvements in $1 · checked at $2'], [/^Clique para atualizar$/, 'Click to update'], [/^Clique para procurar atualização$/, 'Click to check for updates'],
  [/^(\d+) online\.?$/, '$1 online'], [/^Versão (\S+) disponível$/, 'Version $1 available'], [/^Versão (\S+) · verificado às (.+)$/, 'Version $1 · checked at $2'],
  [/^Instalar a versão (.+)\?$/, 'Install version $1?'], [/^Baixando a versão (.+)…$/, 'Downloading version $1…'], [/^Novidades desde a (.+)$/, "What's new since $1"],
  [/^Novidades da (.+)$/, "What's new in $1"], [/^Reinstala a versão (.+)\. O perfil é mantido\.$/, 'Reinstalls version $1. Your profile is kept.'],
  [/^Versão (\S+) disponível\. Clique de novo para atualizar\.$/, 'Version $1 available. Click again to update.'], [/^Reagiu com (.+) à sua mensagem$/, 'Reacted $1 to your message'],
  [/^Você cutucou (.+)\.$/, 'You nudged $1.'], [/^(.+) te cutucou!$/, '$1 nudged you!'], [/^(\d+\+?) novas?$/, '$1 new'], [/^Chamada perdida às (.+)$/, 'Missed call at $1'],
  [/^(.+) não atendeu · (.+)$/, '$1 did not answer · $2'], [/^Chamada recusada às (.+)$/, 'Call declined at $1'], [/^Chamada às (.+) · (.+)$/, 'Call at $1 · $2'],
  [/^Chamada em andamento · desde (.+)$/, 'Call in progress · since $1'], [/^Chamada às (.+)$/, 'Call at $1'], [/^Chamada · (.+)$/, 'Call · $1'],
  [/^(\d+) votos?$/, (_, n) => `${n} vote${n === '1' ? '' : 's'}`], [/^(\d+) (?:vai|vão)$/, '$1 going'], [/^(\d+) talvez$/, '$1 maybe'],
  [/^Começa em (\d+) min$/, 'Starts in $1 min'], [/^Mensagem no (.+)$/, 'Message $1'], [/^Mensagem em (.+)$/, 'Message $1'], [/^Mensagem para (.+)$/, 'Message $1'],
  [/^(\d+) mensagens fixadas$/, '$1 pinned messages'], [/^1 mensagem fixada$/, '1 pinned message'], [/^Diga oi para (.+)$/, 'Say hi to $1'],
  [/^(.+) reagiu com (.+)$/, '$1 reacted $2'], [/^(.+) está offline\.?$/, '$1 is offline'], [/^(.+) está numa versão antiga$/, '$1 is on an old version'],
  [/^Baixar (.+)$/, 'Download $1'], [/^(.+) está digitando$/, '$1 is typing'], [/^(.+) e (.+) estão digitando$/, '$1 and $2 are typing'], [/^Sair de (.+)\?$/, 'Leave $1?'],
  [/^Chave do GIF recebida de (.+)\.$/, 'GIF key received from $1.'], [/^Chave do GIF enviada para (.+)\.$/, 'GIF key sent to $1.'], [/^Apertar para falar \((.+)\)$/, 'Push to talk ($1)'],
  [/^Apertar para falar: (.+)$/, 'Push to talk: $1'], [/^(.+) está ao vivo$/, '$1 is live'], [/^(.+) ao vivo$/, '$1 live'], [/^(\d+) na sala$/, '$1 in the room'],
  [/^(\d+) pessoas$/, '$1 people'], [/^Conversa do (.+)$/, '$1 chat'], [/^(.+) entrou$/, '$1 joined'], [/^Upload: ~(.+) Mbps \((.+) Mbps × (\d+) pessoas?\)\.$/, 'Upload: ~$1 Mbps ($2 Mbps × $3)'],
  [/^Sobre · (.+)$/, 'About · $1'], [/^Offline desde (.+)$/, 'Offline since $1'], [/^Offline (.+)$/, 'Offline $1'], [/^Visto por último em (.+)$/, 'Last seen $1'],
  [/^Câmera de (.+)$/, "$1's camera"], [/^Live de (.+)$/, "$1's stream"], [/^(.+) em outra janela$/, '$1 in another window'], [/^Excluir (.+)\?$/, 'Delete $1?'],
  [/^Mínimo de (\d+) caracteres$/, 'At least $1 characters'], [/^Máximo de (\d+) caracteres$/, 'At most $1 characters'], [/^A chave de (.+) mudou\. Confira no cartão\.$/, "$1's key changed. Check their card."], [/^Salvo (\d+)$/, 'Saved $1'], [/^Versão diferente(.*)$/, 'Different version$1'],
  [/^Sensação (.+)$/, 'Feels like $1'], [/^(.+) às (\d{1,2}:\d{2}(?: [AP]M)?)$/, '$1 at $2'], [/^ninguém na voz$/, 'nobody in voice'],
  [/^Este servidor usa (.+)$/, 'This server uses $1'],
  [/^Você está em (.+)$/, 'You are on $1'],
  [/^(\d+) jogadores$/, '$1 players'],
  [/^Jogador (\d+)$/, 'Player $1'],
  [/^(.+) está no controle$/, '$1 has control'],
  [/^(.+) passou o controle para você\.$/, '$1 passed you control.'],
  [/^Pedido por (.+)$/, 'Requested by $1'],
  [/^A seguir · (\d+)$/, 'Up next · $1'],
  [/^Jogando (.+)$/, 'Playing $1'], [/^Ouvindo no (.+)$/, 'Listening on $1'], [/^Ouvindo (.+)$/, 'Listening to $1'],
  [/^normal: (\d+) ms$/, 'usual: $1 ms'],
  [/^há (\d+) min$/, '$1 min ago'], [/^há 1 hora$/, '1 hour ago'], [/^há (\d+) horas$/, '$1 hours ago'], [/^há (\d+) dias$/, '$1 days ago'], [/^há 1 mês$/, '1 month ago'],
  [/^há (\d+) meses$/, '$1 months ago'], [/^há 1 dia$/, '1 day ago'], [/^há 1 ano$/, '1 year ago'], [/^há (\d+) anos$/, '$1 years ago'],
  [/^(.+) · (.+)$/, (_, a, b) => `${traduzirMiolo(a) ?? a} · ${traduzirMiolo(b) ?? b}`], // "Microfone · ligado", "Voz conectada · Chat 1"
  [/^(Bom dia|Boa tarde|Boa noite|Olá),$/, (_, a) => `${EN[a]},`], [/^(.+): (ligado|desligado)$/, (_, a, b) => `${traduzirMiolo(a) ?? a}: ${b === 'ligado' ? 'on' : 'off'}`],
];

/** Tradução do texto sem os espaços das pontas (ou null). */
function traduzirMiolo(t) {
  if (Object.hasOwn(EN, t)) return EN[t];
  for (const [re, s] of EN_PADROES) if (re.test(t)) return t.replace(re, s);
  return null;
}
function traduzirTexto(t) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t);
  if (!m[2] || m[2].length > 300) return t;
  const r = traduzirMiolo(m[2]);
  return r == null ? t : m[1] + r + m[3];
}
// dicas com título e texto ("Título|texto"): cada parte
// (a dica inteira tem tradução própria? vale ela; senão, parte por parte)
const traduzirAtr = (v) => (Object.hasOwn(EN, v.trim()) ? traduzirTexto(v) : v.split('|').map(traduzirTexto).join('|'));

// conteúdo das pessoas: nunca traduz (mensagem "Sair" continua "Sair")
const SEM_TRADUCAO = '.corpo, .bio, .previa, .ult, .ultima, .onde, [contenteditable], [translate="no"], .ini-nome, #inicio-grupo, .dm-nome, #dm-nome';
const ATRS = ['placeholder', 'title', 'aria-label', 'data-dica', 'alt'];
const textoOrig = new WeakMap(), textoFeito = new WeakMap(), atrOrig = new WeakMap();

function traduzirNo(n) {
  if (n.nodeType === 3) {
    const v = n.nodeValue;
    if (!v.trim() || textoFeito.get(n) === v || n.parentElement?.closest(SEM_TRADUCAO)) return;
    const t = traduzirTexto(v);
    if (t !== v) { textoOrig.set(n, v); textoFeito.set(n, t); n.nodeValue = t; }
    return;
  }
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.closest(SEM_TRADUCAO)) return;
  for (const a of ATRS) traduzirAtributo(n, a);
  for (let f = n.firstChild; f; f = f.nextSibling) traduzirNo(f);
}
function traduzirAtributo(n, a) {
  const v = n.getAttribute(a);
  if (!v) return;
  const o = atrOrig.get(n);
  if (o?.[a]?.feito === v) return;
  const t = traduzirAtr(v);
  if (t === v) return;
  atrOrig.set(n, { ...o, [a]: { orig: v, feito: t } });
  n.setAttribute(a, t);
}
/** De volta ao português: só o que ainda está como foi traduzido (o que mudou depois já veio em português). */
function destraduzir(n) {
  if (n.nodeType === 3) { if (textoFeito.get(n) === n.nodeValue) n.nodeValue = textoOrig.get(n); textoFeito.delete(n); return; }
  if (n.nodeType !== 1) return;
  const o = atrOrig.get(n);
  if (o) { for (const [a, x] of Object.entries(o)) if (n.getAttribute(a) === x.feito) n.setAttribute(a, x.orig); atrOrig.delete(n); }
  for (let f = n.firstChild; f; f = f.nextSibling) destraduzir(f);
}

let observador = null;
function aplicarIdioma() {
  const en = eu.idioma === 'en';
  document.documentElement.lang = en ? 'en' : 'pt-BR';
  if (en && !observador) {
    observador = new MutationObserver((lista) => {
      for (const r of lista) {
        if (r.type === 'characterData') traduzirNo(r.target);
        else if (r.type === 'attributes') { if (!r.target.closest(SEM_TRADUCAO)) traduzirAtributo(r.target, r.attributeName); }
        else for (const n of r.addedNodes) traduzirNo(n);
      }
    });
    observador.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATRS });
    traduzirNo(document.body);
    document.title = traduzirTexto(document.title);
  } else if (!en && observador) {
    observador.disconnect(); observador = null;
    destraduzir(document.body);
  }
  if (typeof forcarInicio === 'function') forcarInicio(); // a data do Início vem formatada no idioma
}

// ------------------------------------------------------------ teste rápido (no console das cópias de teste)
function testarIdioma() {
  const ok = (c, m) => { if (!c) throw new Error('idioma: ' + m); };
  ok(traduzirTexto(' Salvar ') === ' Save ', 'espaços');
  ok(traduzirTexto('Diga oi para Ana') === 'Say hi to Ana', 'padrão');
  ok(traduzirTexto('Microfone · Chat 1') === 'Microphone · Chat 1', 'partes');
  ok(traduzirTexto('há 3 horas') === '3 hours ago', 'tempo');
  ok(traduzirAtr('Ocupado|Sem notificações') === 'Busy|No notifications', 'dica');
  ok(traduzirTexto('xyz qualquer') === 'xyz qualquer', 'sem tradução');
  return 'ok';
}
