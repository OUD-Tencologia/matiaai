#!/usr/bin/env bash
# Verifica as regras de UI da spec 002 (contracts/ui-components.md — "Regras de uso").
# Uso: npm run check:ui   (sai com código 1 se alguma regra for violada)
set -uo pipefail
cd "$(dirname "$0")/../src/app"

fail=0
check() {
  local title="$1"; shift
  local out
  out=$("$@" 2>/dev/null || true)
  if [[ -n "$out" ]]; then
    echo "✗ $title"
    echo "$out" | sed 's/^/    /'
    fail=1
  else
    echo "✓ $title"
  fi
}

# US1 — notificações centralizadas
check "MessageService usado só em core/notification e app.config" \
  bash -c "grep -rn 'MessageService' --include=*.ts . | grep -v -e 'core/notification/' -e 'app.config.ts' -e '\.spec\.ts'"
check "<p-toast> só em app.html" \
  bash -c "grep -rn '<p-toast' --include=*.html . | grep -v '^./app.html'"

# US2 — botões só via app-button (itens de lista clicáveis usam app-card interactive)
check "Nenhum <button>, <p-button> ou pButton em features/ e layout/" \
  bash -c "grep -rnE '<button|<p-button|\\bpButton\\b' --include=*.html features layout"

# US3 — modais via app-modal e confirmações via ConfirmService
check "Nenhum <p-dialog>, <p-confirmDialog> ou overlay manual de modal em features/ e layout/" \
  bash -c "grep -rnEi '<p-dialog|<p-confirmdialog|class=\"modal-overlay' --include=*.html features layout"
check "ConfirmationService usado só em core/confirm e app.config" \
  bash -c "grep -rn 'ConfirmationService' --include=*.ts . | grep -v -e 'core/confirm/' -e 'app.config.ts' -e '\.spec\.ts'"

# US5 — dependências entre camadas (contracts/project-structure.md)
check "Uma área (features/<x>) não importa outra área" \
  bash -c "grep -rnE \"from '(@features/|(\\.\\./){3,})\" --include=*.ts features"
check "core não importa features nem shared/ui" \
  bash -c "grep -rnE \"from '(@features/|@shared/ui|[./]*features/|[./]*shared/ui)\" --include=*.ts core"
check "shared não importa features" \
  bash -c "grep -rnE \"from '(@features/|[./]*features/)\" --include=*.ts shared"

# Polish — SC-008: nenhum SCSS de tela/componente de área passa de 300 linhas
check "Nenhum SCSS em features/ com mais de 300 linhas" \
  bash -c "find features -name '*.scss' -exec wc -l {} + | awk '\$2 != \"total\" && \$1 > 300 { print \$2 \": \" \$1 \" linhas\" }'"

if [[ $fail -ne 0 ]]; then
  echo
  echo "Regras de UI violadas — veja specs/002-frontend-design-system/contracts/ui-components.md"
  exit 1
fi
