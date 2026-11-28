import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Moldura comum das telas de autenticação (spec 002 — T074): painel da marca à esquerda e
 * cartão do formulário à direita. O conteúdo da tela entra por projeção.
 */
@Component({
  selector: 'app-auth-shell',
  templateUrl: './auth-shell.html',
  styleUrl: './auth-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {
  readonly title = input<string>();
  readonly subtitle = input<string>();
}
