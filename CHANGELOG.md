# Versões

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
