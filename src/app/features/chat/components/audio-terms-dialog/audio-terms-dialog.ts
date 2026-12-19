import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AUDIO_TERMS_PARAGRAPHS, AudioTermsService } from '@core/audio/audio-terms.service';
import { audioErrorCode, audioErrorDetails } from '@core/audio/audio-evidence-api.service';
import { Button } from '@shared/ui/button/button';
import { Modal } from '@shared/ui/modal/modal';

/** Diálogo do termo de uso de gravações (spec 007, FR-001a). Aberto por `AudioTermsService.solicitarAceite`. */
@Component({
  selector: 'app-audio-terms-dialog',
  imports: [Modal, Button],
  templateUrl: './audio-terms-dialog.html',
  styleUrl: './audio-terms-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AudioTermsDialog {
  protected readonly terms = inject(AudioTermsService);
  protected readonly paragrafos = AUDIO_TERMS_PARAGRAPHS;
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly aberto = computed(() => this.terms.pedido() !== null);

  protected aceitar(): void {
    const pedido = this.terms.pedido();
    if (!pedido) return;
    this.salvando.set(true);
    this.erro.set(null);
    this.terms.accept(pedido.version).subscribe({
      next: () => {
        this.salvando.set(false);
        this.terms.responder(true);
      },
      error: (err: unknown) => {
        this.salvando.set(false);
        // Termo atualizado enquanto a janela estava aberta: mostra e pede o aceite da versão nova
        const nova = audioErrorCode(err) === 'TERMS_VERSION_MISMATCH' ? audioErrorDetails<{ current_version: string }>(err)?.current_version : null;
        if (nova) {
          this.terms.pedido.set({ version: nova });
          this.erro.set('O termo foi atualizado. Leia de novo e confirme.');
        } else {
          this.erro.set('Não foi possível registrar o aceite. Tente de novo.');
        }
      },
    });
  }

  protected recusar(): void {
    if (this.salvando()) return;
    this.erro.set(null);
    this.terms.responder(false);
  }

  protected onVisible(v: boolean): void {
    if (!v && this.aberto()) this.recusar();
  }
}
