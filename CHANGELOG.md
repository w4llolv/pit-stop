# Versões

## 4.0.1 (22/12/2026)
- Correção do primeiro acesso de outra pessoa: a tela de permissões do Google deixa desmarcar itens, e sem
  "Planilhas" o app dava "Você não tem permissão para chamar SpreadsheetApp.openById". Agora o app confere
  as permissões ao abrir e, se faltar alguma, mostra o botão **Autorizar o Pit Stop** com o passo a passo
  (marcar "Selecionar tudo"). A mensagem "sem acesso" só aparece quando falta mesmo o acesso à planilha.

## 4.0.0 (21/12/2026)
- **Login com a conta Google.** O app passa a rodar com a conta de quem abre ("Executar como: usuário
  que acessa o app"). Só entra quem é dono da planilha ou está na lista da aba nova **Usuarios**;
  quem não está vê uma página "sem acesso" com o e-mail da conta usada.
- **Perfil e acesso** (menu): seu nome no app, lista de quem tem acesso e, para o dono, "Dar acesso"
  (pelo e-mail da conta Google) e "Remover". Dar acesso compartilha a planilha e as pastas dos veículos
  com a pessoa (o Google manda um e-mail para ela); remover tira esse compartilhamento.
- **Vários veículos.** Aba nova **Veiculos** na planilha do Clio, com o Clio como V01. "Adicionar veículo"
  cria uma pasta ao lado da pasta do Clio e uma planilha só daquele veículo (cópia da do Clio, sem os dados,
  com o mesmo plano), e compartilha com quem tem acesso. Cada pessoa escolhe o próprio veículo em uso.
- **Menu no canto superior direito** (suas iniciais): Perfil e acesso, Veículos (mostra o atual; trocar ou
  adicionar), Manual do veículo (PDF da pasta do veículo com "manual" no nome), Pasta no Drive, Abrir
  planilha, Atualizar dados, Instalar no celular, Novidades e Sobre (versão, "Criado por Wallace Oliveira,
  com o Claude (Anthropic)", código no GitHub e nota de privacidade).
- O cabeçalho mostra o nome e a placa do veículo em uso.
- Importar recibos do Gmail (Shell Box e Nubank) fica só para o dono e só no Clio: o app nunca lê o Gmail
  de outra pessoa.
- Arquivo novo: `Conta.gs`. Todas as chamadas do app passam por `app(nome, args)`, que confere o acesso
  e abre a planilha do veículo escolhido.

## 3.4.1 (21/12/2026)
- Bateria: o item do plano virou "Bateria (troca)", a cada 3 anos (bateria dura de 2 a 4); a partir de
  2 anos vale pedir teste de carga. Antes era "Teste da bateria" anual e acusava vencido. Já ajustado na planilha.
- Correção: manutenção registrada pelo app gravava o total do serviço e do item com "#ERROR!"
  (fórmula com vírgula numa planilha em português). Agora o app usa o separador do idioma da planilha
  e copia o formato (data, R$) da linha de cima. O S11 (bateria) já foi corrigido na planilha.

## 3.4.0 (21/12/2026)
- km opcional ao registrar manutenção ("Fiz essa troca" e "+ Manutenção"), ao revisar nota de serviço
  e no formulário do menu da planilha. Serviço antigo sem km anotado pode ser lançado só com a data.
- Plano, coluna F (último km): agora é o km do registro mais recente daquele item. Se ele não tem km,
  fica vazio e o item é acompanhado só pelo tempo (antes pegaria o km de um registro mais antigo e
  podia acusar vencido por km sem estar). Fórmula já atualizada na planilha; os valores atuais não mudaram.

## 3.3.1 (21/12/2026)
- Correção: a 3.3.0 escrevia as fórmulas dos itens novos do Plano com vírgula, e a planilha (em
  português) usa ponto e vírgula. As 7 linhas ficaram com "#ERROR!" e o app parou de abrir
  ("Cannot read properties of null (reading 'carro')"). As fórmulas já foram consertadas na planilha.
- Agora as linhas novas copiam as fórmulas da linha 2 (funciona em qualquer idioma), e o app
  conserta sozinho, uma vez, linhas do Plano com erro.
- Uma célula com erro no Plano não trava mais o app: ela é lida como vazia.

## 3.3.0 (21/12/2026)
- Botão "Contatar mecânico": o telefone fica numa linha só ("WhatsApp · (11) 94713-9595").
- Mensagem do WhatsApp no modelo do Wallace: "Olá! Bom dia!" (boa tarde/boa noite pelo horário),
  o carro com a placa e "Itens que preciso de manutenção:" numerados, cada um com contexto.
  O texto de cada item vem da coluna nova `texto_mecanico` do Plano (dá para editar na planilha);
  sem texto, o app escreve o nome e quando foi feito pela última vez. Quando o item é registrado
  como feito, o texto é apagado para não ficar velho. Itens nunca registrados vão numa linha
  "verificar também" no fim.
- Plano de manutenção preventiva revisado (aplicado sozinho na primeira abertura, uma vez só):
  - Novos: fluido da direção hidráulica (2 anos/40 mil km), revisão dos freios (1 ano/10 mil km),
    velas de ignição (30 mil km/3 anos), correia de acessórios e tensor (60 mil km/4 anos),
    teste da bateria (1 ano), revisão da suspensão e da direção (1 ano/20 mil km) e
    ar-condicionado (1 ano/15 mil km).
  - O registro de 07/06/2023 "Óleo de direção hidráulica" passa para a categoria nova `fluido_direcao`.
  - Observações do óleo do motor e da correia dentada atualizadas com o intervalo do fabricante.
  - Itens sem nenhum registro aparecem como "Verificar" (contam em "Em breve") em vez de "Em dia".
- Leitura das notas: reconhece velas, bateria, correia de acessórios, ar-condicionado e fluido da direção.

## 3.2.0 (21/12/2026)
- Pendências: tocar numa pendência (ou no lápis) abre a edição: descrição, data, km e observação.
  Dali também dá para marcar como feita ou excluir (pede um segundo toque para confirmar).
- Combustível: os recibos do Shell Box estavam gravados em dobro. A causa eram duas importações
  rodando ao mesmo tempo (gatilho de hora em hora + botão). Agora a importação inteira fica travada,
  e as duplicatas que já existiam são apagadas sozinhas na primeira abertura do app (também pelo
  menu 🚗 Clio > Remover abastecimentos duplicados). Os dois abastecimentos de R$ 50 de 19/11/2026
  são recibos diferentes no Shell Box e continuam.
- Nome do posto: recibos com desconto gravavam "R$ 1,54 Valor final pago… Posto: …"; agora fica só o
  nome (os já gravados são corrigidos na mesma limpeza).
- Extratos da Nubank: a importação também ficou travada para não duplicar.
- Início: "Gasto no mês" abre a aba Gastos; "Consumo médio" e "Custo por km" abrem Combustível.
  A versão do app aparece no fim da tela.
- Manutenção: botão "Contatar mecânico", que abre o WhatsApp do (11) 94713-9595 com uma mensagem
  pronta (placa e itens vencidos). Número em `MECANICO` no `Code.gs`.
- Título da aba e tela de abertura: "Pit Stop".
- Página de abertura (`docs/`): no padrão do Beri Finanças (ícone, nome, subtítulo, botão e versão),
  sem barra de rolagem e instalável (`display: standalone` + service worker). Antes o manifest usava
  `display: browser`, que o Chrome não aceita para instalar, e o link `?abrir=1` redirecionava na hora.
- Repositório: código completo do Apps Script em `apps-script/`.

## 3.1 (13/12/2026)
- Leitura das notas de serviço (`Notas.gs`, aba Notas) com revisão no app antes de gravar.

## 3.0 (13/12/2026)
- Interface nova (Início, Manutenção, Combustível, Gastos, botão +), formulários em bottom sheet.
