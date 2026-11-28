import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Indicador giratório do design system (spec 002 — `app-spinner`). */
@Component({
  selector: 'app-spinner',
  template: `
    <span class="app-spinner" [class]="'app-spinner--' + size()" role="status">
      <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
      <span class="app-spinner__label">{{ label() }}</span>
    </span>
  `,
  styleUrl: './spinner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Spinner {
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly label = input('Carregando');
}
