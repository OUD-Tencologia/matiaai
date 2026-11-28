import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { environment } from '@env/environment';

/** Avatar do design system (spec 002 — `app-avatar`): foto ou iniciais do nome. */
@Component({
  selector: 'app-avatar',
  template: `
    <span class="app-avatar" [class]="'app-avatar--' + size()" [attr.title]="name()">
      @if (url() && !failed()) {
        <img [src]="url()" [alt]="name()" (error)="failed.set(true)" />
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

  /** Fotos enviadas ficam na API ("/api/profile/avatar/..."): o caminho relativo ganha o host da API. */
  protected readonly url = computed(() => {
    const src = this.src();
    if (!src) return null;
    return src.startsWith('/api/') ? `${environment.apiUrl}${src}` : src;
  });

  constructor() {
    // Uma foto nova pode carregar mesmo que a anterior tenha falhado
    effect(() => {
      this.url();
      this.failed.set(false);
    });
  }

  protected readonly initials = computed(() => {
    const parts = this.name().trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    const first = parts[0][0] ?? '';
    const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
    return (first + last).toUpperCase();
  });
}
