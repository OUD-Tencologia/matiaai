# Arquitetura do frontend MATIA

Este guia explica como o código do frontend está organizado, quais regras valem entre as camadas
e como criar uma nova área funcional. Ele foi escrito a partir da spec 002 (design system), em
`specs/002-frontend-design-system/contracts/`.

> Verificação automática: `npm run lint:styles` (tokens nos estilos) e `npm run check:ui` (regras
> de uso dos componentes e de dependência entre camadas). Rode as duas antes de abrir um PR.

## Estrutura

```text
src/
├── styles.scss                 # só importa styles/*
├── styles/
│   ├── _tokens.scss            # funções mt-color(), mt-space(), mt-text()... → variáveis CSS
│   ├── _mixins.scss            # focus-ring, truncate, below-tablet, reduced-motion, visually-hidden
│   ├── _reset.scss
│   └── _base.scss
├── environments/
└── app/
    ├── app.ts / app.html       # <router-outlet>, <p-toast> e <p-confirmdialog> (únicos no app)
    ├── app.config.ts           # router, http + interceptors, preset do PrimeNG
    ├── app.routes.ts           # só loadChildren por área + redirects
    ├── core/                   # serviços singleton; nunca importa features/ nem shared/ui
    │   ├── auth/               # auth.service, auth.models, auth.interceptor, guards/
    │   ├── http/               # error.interceptor
    │   ├── notification/       # NotificationService (toasts)
    │   ├── confirm/            # ConfirmService (diálogos de confirmação)
    │   ├── theme/              # matia-tokens.ts (valores) e matia-preset.ts (preset PrimeNG)
    │   └── models/             # tipos globais
    ├── shared/                 # reutilizável, sem estado de domínio; nunca importa features/
    │   ├── ui/                 # catálogo: avatar, badge, button, card, data-table, empty-state,
    │   │                       #   form-field, modal, page-header, skeleton, spinner
    │   └── pipes/              # br-date, brl-currency, markdown
    ├── layout/                 # main-layout, header, sidebar, footer
    ├── features/               # uma pasta por área funcional (ver abaixo)
    └── dev/catalog/            # catálogo visual dos componentes — rota só em desenvolvimento
```

### Áreas funcionais (`features/<area>/`)

Todas seguem o mesmo formato:

```text
features/<area>/
├── <area>.routes.ts            # rotas da área (carregadas com loadChildren)
├── data/                       # services HTTP, models e helpers puros da área
├── components/<nome>/          # partes da tela (lista, painel, formulário, modal...)
└── pages/<nome>/               # página roteada: orquestra dados e estado
```

| Área | Componentes |
|------|-------------|
| `auth` | `auth-shell` (moldura das 5 telas de login, 2FA, primeiro acesso, esqueci e redefinir senha) |
| `chat` | `conversation-list`, `message-list`, `message-bubble`, `chat-composer`, `attachment-chip`, `chat-empty-state` |
| `usuarios` | `user-list`, `user-detail-panel`, `user-form-modal` |
| `empresas` | `company-list`, `company-detail-panel`, `company-form-modal` |
| `llm-config` | `llm-config-list`, `llm-config-panel`, `llm-config-form-modal` |
| `perfil` | `profile-info-form`, `password-change-form`, `two-factor-card` |
| `dashboard`, `consulta-juridica` | só a página (telas pequenas) |

## Regras de dependência

| De → Para | Permitido? |
|-----------|------------|
| `features/*` → `core`, `shared` | Sim |
| `features/*` → `layout` | Não |
| `features/a` → `features/b` | **Não**: o que for comum vai para `shared/` (UI) ou `core/` (serviço) |
| `shared/*` → `core/*` | Só `core/models` e `core/theme` |
| `shared/*` → `features/*` | **Não** |
| `core/*` → `features/*` ou `shared/ui` | **Não** |
| `layout/*` → `core`, `shared` | Sim |

O `npm run check:ui` bloqueia: uma área importando outra (via `@features/` ou `../../../`),
`core` importando `features`/`shared/ui` e `shared` importando `features`.

> Duplicação consciente: `perfil/data/company-lookup.service.ts` e
> `usuarios/data/company-lookup.service.ts` são cópias pequenas, para que uma área não dependa
> de `empresas`. Se aparecer uma terceira, o lugar certo é `core/`.

## Páginas e componentes

- **Páginas** (`pages/`) carregam dados, guardam o estado da tela em signals e decidem o que
  salvar. Exemplo: `usuarios.ts` carrega a lista, aplica os filtros com `computed` e salva ou
  exclui.
- **Componentes** (`components/`) recebem dados por `input()` e avisam por `output()`. Use
  `ChangeDetectionStrategy.OnPush`.
- **Formulário de edição** recebe o objeto por input e edita uma **cópia** com `linkedSignal`.
  Assim nada muda na lista antes de salvar, e a cópia se refaz quando outro item é selecionado.
- **Exceção permitida:** um componente pode injetar um service de `data/` da **própria área**
  quando encapsula um fluxo completo e isolado. Exemplos: modal de cadastro
  (`user-form-modal`, `company-form-modal`, `llm-config-form-modal`) e cartões de senha e 2FA
  do perfil. Ele chama a API e emite um evento (`created`/`saved`) para a página recarregar.
- **HTTP** só em `core/**/*.service.ts` (infra global) e `features/<area>/data/*.service.ts`.
  Componentes e páginas nunca usam `HttpClient` diretamente.
- **Listas imutáveis:** atualize arrays com `signal.update(l => [...l, item])` e nunca com
  `push`. Componentes OnPush só percebem a troca de referência.

## Regras de uso dos componentes

1. Telas não usam `<button>` nativo nem `p-button`: sempre `app-button`. Itens de lista
   clicáveis usam `app-card interactive`.
2. Telas não usam `p-dialog` nem overlay próprio: sempre `app-modal`. Confirmações via
   `ConfirmService` (`confirmDelete(...)`).
3. Telas não injetam `MessageService`/`ConfirmationService`. Use `NotificationService`
   (`success`, `error`, `warn`, `info`, `httpError`) e `ConfirmService`.
4. Botão `type="submit"` não recebe `(clicked)`: o envio é pelo `(ngSubmit)` do formulário.
5. Estilos usam apenas tokens (`mt-color()`, `mt-space()`, `mt-text()`, `mt-radius()`...). O
   Stylelint bloqueia hex, `rgb()`, `px` em `font-size`/`border-radius`/`box-shadow` e
   `z-index` numérico.
6. Textos longos em `app-button`, título de `app-modal`, `app-badge` e título de
   `app-page-header` são truncados e mostram o texto completo em tooltip.
7. Conteúdo vindo de `[innerHTML]` (ex.: markdown do chat) só recebe estilo com `::ng-deep`
   dentro de um seletor do próprio componente (`.msg-markdown ::ng-deep p { ... }`).
8. Nenhum SCSS de tela passa de 300 linhas. Se crescer, extraia componentes.

Veja todos os componentes e variações em `/dev/catalog` (`npm start`).

## Convenções

- **Arquivos**: kebab-case; sufixos `.service.ts`, `.models.ts`, `.routes.ts`, `.guard.ts`,
  `.interceptor.ts`; componentes sem sufixo (`login.ts`, padrão do Angular 20).
- **Seletores**: prefixo `app-`.
- **Imports**: aliases `@core/*`, `@shared/*`, `@layout/*`, `@features/*`, `@env/*` para cruzar
  camadas; caminhos relativos só dentro da própria área.
- **Estado**: signals (`signal`, `computed`, `linkedSignal`, `model`); RxJS para HTTP e fluxos
  assíncronos.
- **Acessibilidade**: `app-button variant="icon"` exige `ariaLabel`; grupos de campos sem
  `<label>` (ex.: `p-inputOtp`) ficam num contêiner com `role="group"` e `aria-labelledby`;
  respeite `prefers-reduced-motion` com o mixin `reduced-motion`.

## Passo a passo: nova área funcional

Exemplo: `templates` (modelos de documento da spec 001).

1. **Pastas**: crie `src/app/features/templates/` com `data/`, `components/` e `pages/`.
2. **Dados**: em `data/`, crie `templates.models.ts` e `templates.service.ts`
   (`@Injectable({ providedIn: 'root' })`, `HttpClient` e `environment.apiUrl` de `@env/environment`).
   Erros HTTP já são tratados pelo `error.interceptor`. Na tela, use
   `notify.httpError(err, 'mensagem amigável')`.
3. **Página**: `pages/templates/templates.{ts,html,scss}`. Comece com
   `<app-page-header title="..." subtitle="...">` e ponha as ações no slot `page-actions`.
4. **Componentes**: separe lista, painel e modal em `components/<nome>/`, com inputs e outputs e
   `OnPush`.
5. **Rotas**: crie `templates.routes.ts`:

   ```ts
   export const TEMPLATES_ROUTES: Routes = [
     { path: '', loadComponent: () => import('./pages/templates/templates').then((m) => m.Templates) },
   ];
   ```

   E registre em `app.routes.ts`, dentro do layout autenticado:

   ```ts
   { path: 'templates', loadChildren: () => import('@features/templates/templates.routes').then((m) => m.TEMPLATES_ROUTES) },
   ```

6. **Menu**: adicione o item no `layout/sidebar`. Se a área for restrita, use a checagem de papel
   do sidebar e um guard na rota (`core/auth/guards`).
7. **Verifique**: `npm run lint:styles && npm run check:ui && npm test -- --watch=false` e
   `npm run build`.
