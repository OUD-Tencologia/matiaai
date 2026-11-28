import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Esqueleto de carregamento do design system (spec 002 — `app-skeleton`). */
@Component({
  selector: 'app-skeleton',
  template: `
    @for (line of linesArray(); track $index; let last = $last) {
      <span
        class="app-skeleton"
        [class]="'app-skeleton--' + shape()"
        [style.width]="shape() === 'text' && last && lines() > 1 ? '60%' : width()"
        [style.height]="height()"
      ></span>
    }
  `,
  styleUrl: './skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
})
export class Skeleton {
  readonly shape = input<'text' | 'rect' | 'circle'>('text');
  readonly width = input<string>('100%');
  readonly height = input<string | null>(null);
  readonly lines = input(1);

  protected readonly linesArray = computed(() => Array.from({ length: Math.max(1, this.lines()) }));
}
