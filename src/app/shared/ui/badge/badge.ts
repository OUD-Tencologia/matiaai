import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeSeverity = 'success' | 'warn' | 'danger' | 'info' | 'neutral' | 'accent';

/** Etiqueta de status do design system (spec 002 — `app-badge`). */
@Component({
  selector: 'app-badge',
  template: `<span class="app-badge" [class]="'app-badge--' + severity() + ' app-badge--' + size()"><ng-content /></span>`,
  styleUrl: './badge.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.title]': 'tooltip() ?? null' },
})
export class Badge {
  readonly severity = input<BadgeSeverity>('neutral');
  readonly size = input<'sm' | 'md'>('md');
  /** Texto completo exibido ao passar o mouse (útil quando o conteúdo é truncado). */
  readonly tooltip = input<string>();
}
