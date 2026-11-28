import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** Avatar do design system (spec 002 — `app-avatar`): foto ou iniciais do nome. */
@Component({
  selector: 'app-avatar',
  template: `
    <span class="app-avatar" [class]="'app-avatar--' + size()" [attr.title]="name()">
      @if (src() && !failed()) {
        <img [src]="src()" [alt]="name()" (error)="failed.set(true)" />
      } @else {
        <span aria-hidden="true">{{ initials() }}</span>
        <span class="visually-hidden">{{ name() }}</span>
      }
    </span>
  `,
  styleUrl: './avatar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Avatar {
  readonly name = input('');
  readonly src = input<string | null | undefined>(null);
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly failed = signal(false);

  protected readonly initials = computed(() => {
    const parts = this.name().trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    const first = parts[0][0] ?? '';
    const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
    return (first + last).toUpperCase();
  });
}
