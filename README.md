# Pit Stop

Central de manutenção do carro (Renault Clio): serviços, lembretes por km/data,
combustível e gastos. O app roda no Google Apps Script, ligado a uma planilha do Google Sheets.

Este repositório guarda só a **página de atalho** usada para pôr o app na tela inicial do
celular com o ícone do carro verde. O código do Apps Script fica no próprio projeto do Google.

## Pasta `docs/`: atalho da tela inicial

O Apps Script entrega o app dentro de um iframe do Google e não permite `manifest` nem
`apple-touch-icon` na página de fora. Esta página pequena (publicada pelo GitHub Pages)
tem o ícone e o manifest e só redireciona para o app.

- `docs/index.html`: página do atalho. A única configuração é `APP_URL` (URL `/exec` do app).
- `docs/manifest.webmanifest`: nome, cores e ícones para o Android.
- `docs/icones/`: ícone em PNG (32, 180, 192, 512) e SVG.

A pasta se chama `docs` porque o GitHub Pages só publica a raiz ou `/docs`.

### Publicar

Settings > Pages > Build and deployment > Deploy from a branch > `main` / `/docs` > Save.
O endereço fica `https://<usuario>.github.io/pit-stop/`.

### Instalar no celular

Abra o endereço acima no celular e:

- **iPhone (Safari):** Compartilhar > Adicionar à Tela de Início.
- **Android (Chrome):** ⋮ > Adicionar à tela inicial.

O ícone abre o app direto. O app exige login na conta Google do dono ("Somente eu"),
então o link aqui não dá acesso a ninguém mais.
