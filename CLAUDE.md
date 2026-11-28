# Alerta Roblox – contexto para o Claude

Responda sempre em **português do Brasil**, com linguagem simples. O dono (OctavioKonzen) não é programador experiente: dê passos curtos e diga em qual tela/botão clicar.

## O que é
O PC do jogador lê a tela do Roblox (OCR). Quando aparece uma frase configurada, manda um alerta para a nuvem, e a nuvem envia uma notificação push para o app Android do jogador, com:
- o texto da mensagem;
- o nome do jogador;
- o código do servidor (Job ID) e um link para entrar nele.

O app é público e multiusuário: cada pessoa tem conta própria, e cada PC só manda alertas para a conta à qual foi ligado. **Entrar com Discord cria a conta na hora** (site, PC e app; função `usuarioDoDiscord`, e-mail interno `discord_<id>@discord.alertaroblox`; o app abre a sessão com `generateLink` + `verifyOtp`). E-mail/senha continua funcionando no app.

```
pc/monitor.py --(x-chave-pc)--> Supabase Edge Function --(FCM HTTP v1)--> app Android
```

## Estrutura
| Caminho | O que é |
|---|---|
| `pc/monitor.py` | Programa do PC (Python, Windows). Janela moderna em CustomTkinter (cores do app) + ícone na bandeja (pystray), sem console (compilado com Nuitka, `--windows-console-mode=disable`). Login do PC pelo Discord (função `discord-bot`, ações `pc_iniciar`/`pc_resultado`). OCR com RapidOCR, captura com mss. Log em `%APPDATA%\AlertaRoblox\alerta.log`. Pelo Python: `debug`, `imagem`, `conectar` (e-mail), `autoteste` |
| `pc/instalador/` | Inno Setup (`AlertaRoblox.iss`) + `icone.ico` |
| `pc/requirements.txt` | Dependências do PC (usadas no build do .exe) |
| `supabase/migrations/` | SQL do banco (rodado à mão no SQL Editor) |
| `supabase/functions/send-alert/index.ts` | Edge Function (Deno) que recebe o alerta e envia o push pelo Firebase e a mensagem nos canais do Discord |
| `supabase/functions/discord-bot/index.ts` | Edge Function do painel do Discord (aba Discord do app): login com Discord, lista servidores em comum com o bot, admin escolhe o canal |
| `site/index.html` | Site do painel do bot (GitHub Pages, `https://octaviokonzen.github.io/Alerta/`): entrar com Discord (`web_iniciar`, sessão `x-sessao-web`, tabela `sessoes_web`), escolher canal por servidor, links de download. HTML/JS puro |
| **Comando `/info`** (em `discord-bot`) | Informações do Trello do Clover Retribution (quadro `xKxR061L`) no Discord: `/info` + Enter abre menus (seções → itens, páginas de 100) só para quem digitou; o item escolhido é postado no chat para todos. Atalho `/info secao item` com sugestões. Tudo é respondido DIRETO na resposta da interação (menus, troca de menu = type 7, cartão = type 4), porque o trabalho em segundo plano depois de responder é interrompido no Supabase. A cópia do Trello é atualizada quando os PCs pedem as frases (a cada 1 min, se tiver mais de 30 min) e pelo botão "Carregar o Trello agora" do site (ação `trello_atualizar`). Interações assinadas (Ed25519, segredo `DISCORD_PUBLIC_KEY`; "Interactions Endpoint URL" no Developer Portal = URL da `discord-bot`; os comandos são registrados no PING). Cópia do Trello em `trello_listas`/`trello_cartoes`, atualizada a cada 30 min pela API pública (sem chave); textos convertidos sem nenhum link do Trello. Itens agrupados por raridade: pelos cartões-cabeçalho ("Common - 46%") quando a seção começa com um, senão pela etiqueta do Trello (coluna `raridade`, SQL 0013); sem etiqueta = "Outros". Canal permitido por servidor em `discord_info_canal`, configurado **só no site** (ação `info_canal`). SQL 0012. |
| `.github/workflows/site.yml` | Publica a pasta `site/` no GitHub Pages |
| `app/` | App Android em React Native/Expo SDK 53 (JS, sem TypeScript, sem react-navigation) |
| `.github/workflows/instalador-pc.yml` | Gera `AlertaRoblox-Setup-x.y.z.exe` (Windows, Nuitka + Inno Setup) |
| `.github/workflows/app-android.yml` | Gera e assina o APK (expo prebuild + gradle + apksigner) |

## Infra (valores públicos, podem ficar no código)
- **Supabase**: projeto `vtyxkowxnesclwtndbog`, URL `https://vtyxkowxnesclwtndbog.supabase.co`, organização `Alerta_Retribution`, plano Free.
- **Chave pública** (publishable): está em `pc/monitor.py` e `app/app.json`.
- **Edge Function publicada com o nome `smooth-responder`** (não `send-alert`; o nome não pode ser trocado). O PC usa `FUNCAO_ALERTA = "smooth-responder"`. "Verify JWT" está DESLIGADO: o PC se autentica pelo cabeçalho `x-chave-pc`.
- **Firebase**: projeto `alerta-fd83a`; app Android `com.octaviokonzen.alerta`; `app/google-services.json` está no repo (não é secreto).
- **Pacote Android**: `com.octaviokonzen.alerta`. Esquema de link do app: `alertaroblox://` (volta do login com Discord).
- **Discord**: um bot so, de todos. Edge Function `discord-bot` (Verify JWT DESLIGADO). Redirect do OAuth2: `https://vtyxkowxnesclwtndbog.supabase.co/functions/v1/discord-bot`.

- **Repositório público** (o dono escolheu). **Atualização automática**: os builds publicam na Release fixa `ultima` deste repositório (script `.github/publicar.sh`, usa o `github.token`): `AlertaRoblox.apk`, `AlertaRoblox-Setup.exe`, `versao-app.json` e `versao-pc.json`. O PC (`VERSAO`/`CODIGO`, trocados no build) confere ao abrir e a cada 30 min (ou no botão Atualizar do rodapé), baixa e instala sozinho (`/VERYSILENT`, o instalador reabre o programa). O app (`src/Atualizacao.js`) compara `versionCode`, baixa o APK e abre o instalador do Android.

## Segredos (NUNCA colocar no repo nem em mensagens)
- `FIREBASE_SERVICE_ACCOUNT`: segredo da Edge Function no Supabase (JSON da conta de serviço do Firebase).
- `ANDROID_KEYSTORE_PASSWORD`: segredo do GitHub Actions, a senha de `app/release.p12` (alias `alerta`). Sem ela não dá para atualizar o app por cima.
- `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_BOT_TOKEN`: segredos das Edge Functions no Supabase (o token do bot e usado pelas duas funcoes).
- A chave `sb_secret_...` / service_role do Supabase não é usada fora da Edge Function.

## Banco (Supabase)
Tabelas `frases` (frases procuradas, por conta, máx. 30; padrão colocado por `garantir_frases`/`minhas_frases`), `pc_keys` (hash da chave do PC), `push_tokens` (token FCM do celular), `alerts` (histórico, máx. 10 por conta; SQL 0010), `discord_contas` (tokens do Discord, só a Edge Function lê), `discord_estados` (login em andamento) e `discord_servidores` (canal de cada servidor, só admin escolhe), `discord_participantes` (quem manda os próprios alertas para cada servidor; qualquer membro) e `discord_canais` (formato antigo, não usado mais). Todas com RLS: cada usuário vê só o que é dele.
Funções RPC: `criar_chave_pc(p_nome)` (máx. 5 PCs por conta) e `registrar_token(p_token)` (aceita token FCM).
Mudança no banco = criar um novo `supabase/migrations/000N_*.sql` e pedir para o dono rodar no SQL Editor. Não há CLI do Supabase configurada.

## Como publicar mudanças
- **Edge Function**: o dono copia `index.ts` do GitHub (botão "Copy raw file") e cola em Supabase > Edge Functions > smooth-responder > Code > Deploy.
- **APK / .exe**: GitHub > Actions > "App Android (APK)" / "Instalador do PC (Windows)" > Run workflow. Uma tag `v*` gera os dois e anexa na Release.
- O ambiente do Claude não tem rede para Supabase, npm ou pip: valide sintaxe localmente (py_compile; parser do TypeScript) e deixe os builds de verdade para o GitHub Actions.

- **Sem assinatura digital** (o dono decidiu não pagar): o Smart App Control do Windows 11 bloqueia o .exe; o site e o README explicam como desativar. Se um dia assinar: SSL.com eSigner (aceita pessoa física do Brasil) ou Trusted Signing (Azure).

## Convenções
- Textos de interface e mensagens em português. No `monitor.py`, a janela pode ter acentos; o que vai para o log/console fica sem acento.
- Commits pequenos, em português, direto na `main` (o dono pediu para enviar direto).
- **Linha antiga do chat não é evento novo:** cada aparição da frase é reconhecida pela mensagem logo acima dela (`_aparicoes_vistas`, `aparicoes_novas`/`lembrar_aparicoes`); linha no topo com outras embaixo é antiga; só conta como nova a frase nas últimas `ULTIMAS_LINHAS` (4) linhas do chat (mensagem nova entra por baixo); a lista de frases fica congelada por rodada do monitor (`frases = dict(MENSAGENS)`).
- **Contra alerta repetido:** o PC só considera que a frase sumiu depois de `SUMIU_SEG` (15 s) sem vê-la e respeita `COOLDOWN` (30 s) mesmo após reiniciar o monitor (`_ultimos_alertas`). O tempo de repetição de verdade fica na nuvem, separado por destino (tabela `ultimos_envios`, SQL 0014): celular = `config_usuario.intervalo_celular` (o app escolhe, junto com `som_celular`: canal `alerta_som` (volume de alarme) ou `alerta_mudo`; os antigos `alertas`/`alertas_silencio` são apagados porque ficaram mudos em alguns celulares); cada servidor do Discord = `discord_servidores.intervalo` (só admin, no site, ação `intervalo_servidor`). Padrão 6 min. A `smooth-responder` ainda ignora a mesma frase da mesma conta em menos de 25 s (`repetido: true`).
- **Alarme no celular:** o app (Alertas > Notificações do celular > "Tocar como alarme") guarda no próprio celular quantas vezes repetir e a cada quantos segundos (`src/alarme.js`, AsyncStorage). A `smooth-responder` manda, além da notificação, uma mensagem FCM só de dados (`tipo: "alarme"`) que acorda a tarefa `ALARME_ALERTA` (expo-task-manager, definida no `index.js` antes do app) e ela agenda as repetições locais. Abrir o app ou tocar na notificação cancela as repetições (`pararAlarme`).
- **Desempenho (não deixar o Roblox lento):** só monitora com a janela "Roblox" aberta e não minimizada (`roblox_aberto`); processo e thread com prioridade baixa; RapidOCR com 1 thread e `use_cls=False`; OpenCV com 1 thread; o OCR só roda quando o TEXTO da área muda (miniatura da máscara de letras, pixels > 150, então o cenário atrás do chat não conta; relê pelo menos a cada 30 quadros); a leitura é linha por linha com memória (`LeitorComMemoria`: só reconhece linhas novas, as já vistas vêm de um cache por assinatura da máscara) e espera `2 × tempo da leitura` entre leituras (máx. ~1/3 de um núcleo); notas só recalculadas quando o texto muda; a janela só relê o config.json quando o arquivo muda.
- **Chat do Roblox escondido:** o Roblox esconde o chat parado e só o mouse DE VERDADE em cima o mantém visível (PostMessage é ignorado; o dono não quer o cursor se mexendo, então não há opção de manter o chat aberto). Por isso o monitor também procura as frases nas linhas novas do log do Roblox (`LeitorDeLog`, começa do fim do arquivo), que funciona se o jogo gravar a mensagem lá.
- **Vários monitores / marcar a área:** "Escolher área" pergunta o monitor (`perguntar_monitor`: desenho dos monitores na própria janelinha, nada cobre a tela; com 1 monitor não pergunta), tira uma FOTO desse monitor com a janela escondida e abre `area_pela_foto`: janela normal com a foto reduzida, a pessoa arrasta sobre o chat e a posição é convertida para a tela real (botões Salvar / Cancelar / Tirar outra foto). Não usar janelas por cima da tela (travavam no PC do dono, monitor em pé + deitado). Monitores vêm do Windows (`listar_monitores` → `monitores_do_windows`, EnumDisplayMonitors; reserva `mss`). A imagem vai para o Tk como PNG (`tk.PhotoImage`), sem ImageTk. DPI por monitor (`SetProcessDpiAwareness(2)`). `selecionar_area`/`cobrir_monitor` antigos ficaram só no autoteste.
- Erros dentro da janela do PC vão para o quadro Atividade e o `alerta.log` (`report_callback_exception`).
- Antes de mexer no formato do alerta, mantenha compatíveis os três lados: `monitor.py` (payload) ↔ `index.ts` (validação/push) ↔ `app/src/telas/Alertas.js` (exibição).

## Estado atual / pendências
- [ ] Dono rodar o SQL `0002_token_firebase.sql` (se ainda não rodou)
- [x] Criar o segredo `ANDROID_KEYSTORE_PASSWORD` no GitHub
- [x] Primeiro build dos workflows (APK 1.0.1 e .exe) deu certo
- [x] Bot do Discord: `0003_discord.sql`, bot criado (app "Tortilha"), segredos no Supabase, `discord-bot` e `smooth-responder` publicadas, APK novo gerado
- [ ] PC com janela + login pelo Discord: rodar `0004_pc_discord.sql`, publicar a `discord-bot` nova, gerar instalador novo
- [ ] Atualização automática: deixar o repositório público e rodar os dois builds (publicam na Release `ultima`)
- [ ] Site: rodar `0005_site.sql`, publicar a `discord-bot` nova, ligar o GitHub Pages (Settings > Pages > Source: GitHub Actions)
- [ ] Conta pelo Discord: rodar `0006_conta_discord.sql`, publicar a `discord-bot` nova, gerar APK novo
- [ ] Frases na nuvem (app aba Frases, site, janela Frases no PC; PC sincroniza a cada 1 min pela ação `frases`): rodar `0007_frases.sql`, publicar a `discord-bot` nova
- [ ] Mapa (Normal/Jungle) e código do servidor no alerta (janela "Jogador e servidor" do PC → payload `mapa`/`codigo_servidor` → push, Discord e app): rodar `0008_mapa_codigo.sql`, publicar a `smooth-responder` nova (ela salva mesmo sem o SQL)
- [ ] Canal por servidor + membros participam (ações `participar`, `remover` = parar os meus, `desligar` = admin desliga o canal): rodar `0009_servidor_participantes.sql` ANTES de publicar as duas funções novas
- [ ] /info do Trello: rodar `0012_trello_info.sql`, criar o segredo `DISCORD_PUBLIC_KEY`, publicar a `discord-bot` nova, colar a URL da função em Developer Portal > General Information > Interactions Endpoint URL
- [ ] Tempo de repetição por destino + som do celular: rodar `0014_intervalos.sql`, publicar `smooth-responder` e `discord-bot`, gerar APK e .exe
- [ ] Alarme no celular: publicar a `smooth-responder` nova e gerar APK
- [ ] Teste ponta a ponta: instalar o APK, criar conta, `conectar` no PC, `teste`
- Ideias futuras: repetir o alarme no celular até abrir; tela de "esqueci a senha"; excluir conta no app; iPhone (exige conta Apple paga).
