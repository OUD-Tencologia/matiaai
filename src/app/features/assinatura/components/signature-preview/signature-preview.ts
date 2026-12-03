import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Fim de página que imita o bloco gerado no Word: fecho, local/data, imagem (ou linha para assinar),
 * nome em negrito e "Qualificação - OAB nº X/UF" — atualiza ao vivo, sem chamar a API.
 */
@Component({
  selector: 'app-signature-preview',
  templateUrl: './signature-preview.html',
  styleUrl: './signature-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignaturePreview {
  readonly displayName = input('');
  readonly formattedLine = input('');
  readonly city = input<string | null>(null);
  readonly closingText = input<string | null>(null);
  readonly imageUrl = input<string | null>(null);
  /** Data mostrada (padrão: hoje). */
  readonly date = input<Date>(new Date());

  protected readonly nome = computed(() => this.displayName().trim() || 'Seu nome');
  protected readonly linha = computed(() => this.formattedLine().trim() || 'Advogado - OAB nº 000000/UF');
  protected readonly dataLinha = computed(() => {
    const data = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(this.date());
    const cidade = this.city()?.trim();
    return cidade ? `${cidade}, ${data}.` : `${data.charAt(0).toUpperCase()}${data.slice(1)}.`;
  });
}
