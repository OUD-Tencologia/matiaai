import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Estado vazio do design system (spec 002 — `app-empty-state`). Ação no slot `[empty-action]`. */
@Component({
  selector: 'app-empty-state',
  template: `
    <div class="app-empty">
      <i [class]="icon()" class="app-empty__icon" aria-hidden="true"></i>
      <p class="app-empty__title">{{ title() }}</p>
      @if (message()) {
        <p class="app-empty__message">{{ message() }}</p>
      }
      <div class="app-empty__action"><ng-content select="[empty-action]" /></div>
    </div>
  `,
  styleUrl: './empty-state.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
  readonly icon = input('pi pi-inbox');
  readonly title = input.required<string>();
  readonly message = input<string>();
}
