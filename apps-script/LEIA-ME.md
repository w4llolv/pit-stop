# Atualizar o Apps Script (versão 4.0.1)

O código completo do app está nesta pasta. A 4.0 muda quem acessa o app (login com a conta Google),
então além de colar o código é preciso mudar a implantação. Siga na ordem.

**Vindo da 4.0.0?** Só mudaram `Code.gs` e `Conta.gs`: cole os dois, salve e publique uma nova versão
(Implantar > Gerenciar implantações > ✏️ > Versão: Nova versão > Implantar). O resto já está feito.

## 1. Colar o código

1. Abra a planilha **App | Pit Stop** > **Extensões > Apps Script**.
2. Crie o arquivo novo: **+ (Adicionar arquivo) > Script**, nome `Conta` (o editor põe o `.gs`).
3. Para cada arquivo abaixo, abra o de mesmo nome no editor, apague tudo e cole o desta pasta:

   | Arquivo daqui | No editor | Mudou na 4.0? |
   |---|---|---|
   | `Code.gs` | Code.gs | sim (4.0.1 também) |
   | `Conta.gs` | Conta.gs | **novo** (4.0.1 também) |
   | `Notas.gs` | Notas.gs | sim |
   | `Index.html` | Index | sim |
   | `Styles.html` | Styles | sim |
   | `Scripts.html` | Scripts | sim |
   | `Icones.html` | Icones | sim |

4. Salve (Ctrl+S).

## 2. Preparar (uma vez)

1. No editor, na barra de cima, escolha a função **prepararV4** e clique em **Executar**.
2. O Google pede autorização de novo (a 4.0 passa a ler o e-mail da conta de quem entra):
   **Revisar permissões** > sua conta > **Avançado** > **Acessar Pit Stop (não seguro)** > **Permitir**.
3. No registro de execução aparece algo como
   `Pit Stop 4.0.0 pronto. Conta: ...· dono. Pessoas: 1. Veículos: Clio (com manual).`
   Na planilha surgem as abas **Usuarios** (com você como dono) e **Veiculos** (com o Clio).

## 3. Mudar a implantação (mesmo link)

**Implantar > Gerenciar implantações >** selecione a implantação ativa **> ✏️ (Editar)**:

- **Versão:** Nova versão
- **Executar como:** Usuário que acessa o app da Web
- **Quem pode acessar:** Qualquer pessoa com Conta do Google

**Implantar.** O link `/exec` continua o mesmo. "Qualquer pessoa com Conta do Google" só deixa
abrir a página: quem não está na lista do app vê "sem acesso", e sem acesso à planilha ninguém
lê os dados.

Se o editor não deixar mudar "Executar como" nessa implantação, crie uma **Nova implantação**
(App da Web, mesmas opções acima) e mande o link novo: o botão de `docs/index.html` precisa ser trocado.

## 4. Dar acesso a outra pessoa

1. Abra o app > toque nas suas iniciais (canto superior direito) > **Perfil e acesso**.
2. Em **Dar acesso a mais alguém**, digite o e-mail da conta Google da pessoa (de preferência Gmail) e o nome.
   O app compartilha a planilha e as pastas dos veículos com ela (o Google manda um e-mail avisando).
3. Mande para ela o link https://w4llolv.github.io/pit-stop/ (botão **Abrir aplicativo**).

### Primeiro acesso da pessoa

1. Ela abre o link logada na conta Google que você cadastrou.
2. O Google mostra **"O Google não verificou este app"**: é normal em app pessoal feito no Apps Script.
   **Avançado > Acessar Pit Stop (não seguro) > Permitir**.
3. Na lista de permissões, marque **Selecionar tudo** (ou todas as caixas). Se alguma ficar desmarcada,
   o app mostra o botão **Autorizar o Pit Stop** para liberar de novo.
4. A lista de permissões inclui Planilhas, Drive, Gmail e envio de e-mail porque o Apps Script pede tudo o
   que o código do projeto usa. Na prática o app só mexe nas planilhas e pastas dos veículos: a importação
   do Gmail (Shell Box e Nubank) roda só para o dono, e o envio de lembretes só pelo gatilho do dono.
5. Se aparecer "Não foi possível abrir o arquivo" ou um erro do Google, normalmente é porque o navegador
   tem mais de uma conta Google logada. Abra numa aba anônima (entrando só com a conta dela) ou use o
   perfil do Chrome que tem só essa conta.

## Vários veículos

- Menu > **Veículos > Adicionar veículo** cria uma pasta ao lado da pasta do Clio e, dentro dela, a
  planilha "Nome - Pit Stop" (cópia da do Clio, sem os dados, com o mesmo plano de manutenção).
- O Google copia junto o Apps Script da planilha. Essa cópia não precisa de nada: o app continua sendo
  o do Clio, que abre a planilha de cada veículo. Não publique a cópia.
- Para o manual aparecer no menu, salve o PDF na pasta do veículo com "manual" no nome.
- A troca de veículo é por pessoa: cada um pode estar com um veículo diferente aberto.
- Lembretes por e-mail, gatilhos e importação do Gmail continuam só no Clio.

Se algo der errado, em **Gerenciar implantações** volte para a versão anterior (e para "Executar como: Eu"):
ela fica no ar na hora.

## Arquivos

- `Code.gs`: planilha, lembretes, importação do Shell Box e da Nubank, dados do app (`getDashboard`) e gravações.
- `Conta.gs`: quem acessa (aba Usuarios), veículos (aba Veiculos), troca/criação de veículo e a porta única
  `app(nome, args)` pela qual o app chama o servidor.
- `Notas.gs`: leitura das notas de serviço (OCR do Drive) e revisão.
- `Index.html`: estrutura das telas. `Styles.html`: visual. `Scripts.html`: lógica do app. `Icones.html`: ícones e logotipo.

## Onde ajustar

- WhatsApp do mecânico: `MECANICO` no começo do `Code.gs` (só números, com 55 e DDD).
- Versão mostrada no app: `VERSAO_APP` no `Code.gs`.
- Texto de cada item na mensagem do mecânico: coluna P (`texto_mecanico`) da aba Plano.
- Link do manual: coluna `manual_url` da aba Veiculos (o app preenche sozinho quando acha o PDF).
