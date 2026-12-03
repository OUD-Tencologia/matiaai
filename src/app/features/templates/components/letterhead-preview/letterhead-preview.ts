import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { BuilderData } from '../../data/document-template.models';

/**
 * Página A4 em HTML que imita o .docx do formulário guiado (layouts `classic` e `side_band`).
 * Atualiza ao vivo, sem chamar a API (research.md R4). A escala é controlada pelo CSS do host.
 */
@Component({
  selector: 'app-letterhead-preview',
  imports: [NgTemplateOutlet],
  templateUrl: './letterhead-preview.html',
  styleUrl: './letterhead-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LetterheadPreview {
  readonly data = input.required<BuilderData>();
  readonly logoUrl = input<string | null>(null);

  protected readonly cor = computed(() => (/^#[0-9a-fA-F]{6}$/.test(this.data().primary_color) ? this.data().primary_color : '#1E3A5F'));
  protected readonly nome = computed(() => this.data().office_name?.trim() || 'Nome do escritório');
  protected readonly contatosClassic = computed(() => {
    const d = this.data();
    return [[d.address, d.phone], [d.website, d.email]]
      .map((l) => l.filter((x) => x?.trim()).join('  ·  '))
      .filter(Boolean);
  });
  protected readonly contatosFaixa = computed(() => {
    const d = this.data();
    return [d.address, d.phone, d.email, d.website].filter((x): x is string => !!x?.trim());
  });
}
