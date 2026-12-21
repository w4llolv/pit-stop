# Atualizar o Apps Script (versão 3.4.0)

O código completo do app está nesta pasta. Para atualizar:

1. Abra a planilha **Clio - Manutenção** > **Extensões > Apps Script**.
2. Para cada arquivo abaixo, abra o de mesmo nome no editor, apague tudo e cole o desta pasta:

   | Arquivo daqui | No editor | Mudou na 3.3? |
   |---|---|---|
   | `Code.gs` | Code.gs | sim |
   | `Index.html` | Index | sim |
   | `Styles.html` | Styles | sim |
   | `Scripts.html` | Scripts | sim |
   | `Icones.html` | Icones | não |
   | `Notas.gs` | Notas.gs | sim |

3. Salve (Ctrl+S).
4. Publique mantendo o mesmo link: **Implantar > Gerenciar implantações > ✏️ > Versão: Nova versão > Implantar**.
5. Recarregue a planilha (F5) para o menu 🚗 Clio ganhar o item novo.
6. Abra o app. Na primeira abertura ele faz, uma vez só: apaga os abastecimentos duplicados (3.2)
   e acrescenta os itens novos do plano preventivo na aba Plano, com a coluna `texto_mecanico` (3.3).

Não precisa autorizar nada novo: a 3.3 não usa nenhum serviço do Google que a 3.1 já não usasse.

Se algo der errado, em **Gerenciar implantações** volte para a versão anterior: ela fica no ar na hora.

## Arquivos

- `Code.gs`: planilha, lembretes, importação do Shell Box e da Nubank, dados do app (`getDashboard`) e gravações.
- `Notas.gs`: leitura das notas de serviço (OCR do Drive) e revisão.
- `Index.html`: estrutura das telas. `Styles.html`: visual. `Scripts.html`: lógica do app. `Icones.html`: ícones e logotipo.

## Onde ajustar

- WhatsApp do mecânico: `MECANICO` no começo do `Code.gs` (só números, com 55 e DDD).
- Versão mostrada no app: `VERSAO_APP` no `Code.gs`.
- Texto de cada item na mensagem do mecânico: coluna P (`texto_mecanico`) da aba Plano.
