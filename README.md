# MATIA — frontend

Angular 20 + PrimeNG. A arquitetura, as regras entre camadas e o passo a passo para criar uma
nova área estão em **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Rodar localmente

```bash
npm ci
npm start            # http://localhost:4200 — usa environment.development.ts (API em :3002)
```

O catálogo visual dos componentes (`shared/ui`) fica em **http://localhost:4200/dev/catalog**.
Ele só existe em desenvolvimento.

## Scripts

| Comando | O que faz |
|---------|-----------|
| `npm start` | Servidor de desenvolvimento |
| `npm run build` | Build de produção em `dist/matia-frontend/browser` |
| `npm test` | Testes unitários (Karma, modo watch) |
| `npm run test:ci` | Testes uma vez, em Chrome headless (usado no CI) |
| `npm run lint:styles` | Stylelint: estilos só com tokens (sem hex, `rgb()`, `px` soltos...) |
| `npm run check:ui` | Regras de uso dos componentes, dependência entre camadas e limite de 300 linhas por SCSS |

Antes de abrir um PR: `npm run lint:styles && npm run check:ui && npm run test:ci && npm run build`.

## Deploy

Automático: push na `main` → o runner self-hosted da VPS executa
[`infra/vps/deploy.sh`](https://github.com/OUD-Tencologia/MATIA-API/tree/main/infra/vps) (no repo
MATIA-API). O script roda o estágio `test` do Dockerfile (lint de estilos, `check:ui` e testes
com Chromium), faz o build, confere o site pelo nginx e, se a versão nova não responder, volta
a anterior sozinho. Para disparar à mão: aba **Actions → Deploy na VPS → Run workflow**.

## Observações

- **Microfone (pergunta por voz) só funciona em HTTPS ou em `localhost`.** O navegador bloqueia o
  acesso ao microfone em `http://` com IP. Em produção, sirva o app com HTTPS.
