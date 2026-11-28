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

O workflow `.github/workflows/deploy.yml` roda no runner da VPS a cada push na `main`:

1. `docker build --target test`: lint de estilos, `check:ui` e testes unitários (com Chromium
   dentro da imagem). Se algo falhar, o deploy para e o container atual continua no ar.
2. `docker compose up -d --build frontend`: o estágio de build repete lint e `check:ui`, gera o
   build de produção e publica no nginx.

## Observações

- **Microfone (pergunta por voz) só funciona em HTTPS ou em `localhost`.** O navegador bloqueia o
  acesso ao microfone em `http://` com IP. Em produção, sirva o app com HTTPS.
