import { ChangeDetectionStrategy, Component, ElementRef, effect, input, signal, viewChild } from '@angular/core';
import { Spinner } from '@shared/ui/spinner/spinner';

/**
 * Renderiza um .docx no navegador (`docx-preview`). Genérico: recebe o arquivo (Blob/ArrayBuffer),
 * não sabe de onde veio. A biblioteca é carregada sob demanda.
 */
@Component({
  selector: 'app-docx-viewer',
  imports: [Spinner],
  template: `
    @if (rendering()) {
      <div class="docx-viewer__loading"><app-spinner label="Carregando pré-visualização" /></div>
    }
    @if (failed()) {
      <p class="docx-viewer__error" role="alert">Não foi possível mostrar a pré-visualização deste arquivo.</p>
    }
    <div #host class="docx-viewer__page" [class.docx-viewer__page--scaled]="scale() < 1" [style.--docx-scale]="scale()"></div>
  `,
  styleUrl: './docx-viewer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocxViewer {
  readonly file = input<Blob | ArrayBuffer | null>(null);
  /** Escala da página (1 = tamanho real). */
  readonly scale = input(1);

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  protected readonly rendering = signal(false);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      const file = this.file();
      const el = this.host().nativeElement;
      void this.render(file, el);
    });
  }

  private async render(file: Blob | ArrayBuffer | null, el: HTMLElement): Promise<void> {
    el.innerHTML = '';
    this.failed.set(false);
    if (!file) return;
    this.rendering.set(true);
    try {
      const { renderAsync } = await import('docx-preview');
      await renderAsync(file, el, undefined, {
        inWrapper: true,
        ignoreLastRenderedPageBreak: true,
        renderHeaders: true,
        renderFooters: true,
        experimental: true,
      });
    } catch {
      this.failed.set(true);
    } finally {
      this.rendering.set(false);
    }
  }
}
