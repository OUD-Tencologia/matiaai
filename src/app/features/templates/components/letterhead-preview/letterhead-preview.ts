import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { BuilderData, DEFAULT_BODY_FONT, DEFAULT_HEADING_FONT, LAYOUT_LABELS, cssFontFamily } from '../../data/document-template.models';

/** Texto sobre a faixa: branco em cores escuras, quase preto em claras (mesma regra do backend). */
export function textOnColor(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const canal = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#FFFFFF' : '#1A1A1A';
}

/**
 * Página A4 em HTML que imita o .docx do formulário guiado (todos os layouts e as duas fontes).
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
  protected readonly textoNaFaixa = computed(() => textOnColor(this.cor()));
  protected readonly fonteTimbre = computed(() => cssFontFamily(this.data().heading_font, DEFAULT_HEADING_FONT));
  protected readonly fonteCorpo = computed(() => cssFontFamily(this.data().body_font, DEFAULT_BODY_FONT));
  protected readonly layoutLabel = computed(() => LAYOUT_LABELS[this.data().layout] ?? LAYOUT_LABELS.classic);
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
