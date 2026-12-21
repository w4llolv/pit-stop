# Pit Stop

App de manutenção do carro: serviços, lembretes por km/data, notas de serviço, combustível e
gastos, com login pela conta Google e vários veículos. O app roda no **Google Apps Script**,
ligado à planilha "App | Pit Stop" (a do Clio) no Google Drive; cada veículo novo ganha a própria
planilha e pasta.

Página de abertura (instalável no celular): https://w4llolv.github.io/pit-stop/

Este repositório guarda o **código completo e mais atual** do app. Sempre que uma versão nova
é enviada para colar no Apps Script, a pasta `apps-script/` daqui é atualizada junto.

![Pit Stop no celular](imagens/preview.png)

## Pastas

| Caminho | Para que serve |
|---|---|
| `apps-script/` | Código do app, igual ao que está no projeto do Apps Script (`Code.gs`, `Conta.gs`, `Notas.gs`, `Index`, `Styles`, `Scripts`, `Icones`). |
| `apps-script/LEIA-ME.md` | Como atualizar o Apps Script com esta versão. |
| `docs/` | Página de abertura publicada pelo GitHub Pages (é o que o celular instala). |
| `docs/index.html` | Ícone, nome, subtítulo, botão "Abrir aplicativo" (link `/exec` do Apps Script) e versão. |
| `docs/manifest.webmanifest` | Nome, cores e ícones do app instalado (`display: standalone`). |
| `docs/service-worker.js` | Guarda a página de abertura em cache. O app continua precisando de internet. |
| `docs/icones/` | Ícone em PNG (32, 180, 192, 512; as versões "quadrado" são as *maskable* do Android) e SVG. |
| `imagens/` | Imagens do README. |
| `CHANGELOG.md` | O que mudou em cada versão. |

A página fica em `docs/` porque o GitHub Pages publica a raiz ou `/docs`
(Settings > Pages > Deploy from a branch > `main` / `/docs`).

## Instalar no celular

Abra https://w4llolv.github.io/pit-stop/ no celular:

- **Android (Chrome):** ⋮ > **Instalar app** (ou o aviso "Instalar" que aparece embaixo).
- **iPhone (Safari):** Compartilhar > **Adicionar à Tela de Início**.

Cada pessoa entra com a própria conta Google. Só abre para quem está na lista do app
(menu > Perfil e acesso) e tem acesso à planilha; para os outros aparece uma página "sem acesso".
Os IDs de planilha e pastas no código só abrem para essas contas.

## Manutenção do repositório

- Se a implantação do Apps Script mudar de endereço, troque o `href` do botão em `docs/index.html`.
- Ao mudar qualquer arquivo de `docs/`, suba o número em `CACHE_NAME` no `docs/service-worker.js`
  para os celulares baixarem a versão nova.
- A versão anda junto em: `VERSAO_APP` no `Code.gs`, o rodapé de `docs/index.html`,
  `CACHE_NAME` no `docs/service-worker.js`, o `CHANGELOG.md` e o título do `apps-script/LEIA-ME.md`.
