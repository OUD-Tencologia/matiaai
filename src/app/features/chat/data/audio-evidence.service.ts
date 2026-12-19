import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AudioEvidenceApi, audioErrorCode, audioErrorDetails } from '@core/audio/audio-evidence-api.service';
import { AudioTermsService } from '@core/audio/audio-terms.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { serverMessage } from '@core/http/server-message';
import { AUDIO_MAX_BYTES, AudioEvidence, isAudioFile } from '@core/models';
import { firstValueFrom, lastValueFrom } from 'rxjs';
import { filter, tap } from 'rxjs/operators';

/** Resultado do envio de um áudio. */
export type AudioUploadOutcome =
  | { kind: 'enviado'; audio: AudioEvidence }
  | { kind: 'cancelado' }
  | { kind: 'abrir_existente'; audioId: string }
  | { kind: 'erro'; message: string };

/** Motivo para recusar o arquivo antes de enviar (o backend confere de novo, pelo conteúdo). */
export function motivoRecusaAudio(file: { name: string; size: number; type: string }): string | null {
  if (!isAudioFile(file)) return 'Formato não suportado. Envie ogg/opus, mp3, m4a, wav ou webm.';
  if (file.size === 0) return 'O arquivo está vazio.';
  if (file.size > AUDIO_MAX_BYTES) return 'O áudio deve ter até 200 MB.';
  return null;
}

/** Mensagem em pt-BR para as falhas do envio (contracts/api.md, POST /). */
export function mensagemErroEnvio(err: unknown): string {
  const status = err instanceof HttpErrorResponse ? err.status : 0;
  switch (status) {
    case 0:
      return 'Sem conexão com o servidor. Verifique a internet e envie de novo.';
    case 413:
      return 'O áudio deve ter até 200 MB.';
    case 415:
      return serverMessage(err) ?? 'O arquivo não é um áudio válido ou está corrompido.';
    case 422:
      return serverMessage(err) ?? 'O áudio passa do limite de 2 horas. Divida a gravação em partes menores.';
    case 429:
      return 'Muitos envios em pouco tempo. Aguarde alguns minutos e tente de novo.';
    case 403:
      return serverMessage(err) ?? 'O acesso da sua empresa está suspenso.';
    case 404:
      return 'A conversa não foi encontrada.';
    default:
      return serverMessage(err) ?? 'Não foi possível enviar o áudio. Tente de novo.';
  }
}

/**
 * Envio de áudio de prova pelo chat (spec 007, T035): uma requisição por arquivo, com progresso.
 * 428 abre o termo e repete; 409 duplicata pergunta "Guardar cópia" ou "Abrir existente".
 */
@Injectable({ providedIn: 'root' })
export class AudioEvidenceService {
  private readonly api = inject(AudioEvidenceApi);
  private readonly terms = inject(AudioTermsService);
  private readonly confirm = inject(ConfirmService);

  async enviar(file: File, conversationId: string | null, onProgress?: (pct: number) => void): Promise<AudioUploadOutcome> {
    let guardarCopia = false;
    let termoPedido = false;
    for (;;) {
      try {
        const audio = await this.enviarUmaVez(file, conversationId, guardarCopia, onProgress);
        return { kind: 'enviado', audio };
      } catch (err) {
        const codigo = audioErrorCode(err);
        if (codigo === 'TERMS_REQUIRED' && !termoPedido) {
          termoPedido = true;
          const versao = audioErrorDetails<{ current_version: string }>(err)?.current_version ?? '';
          if (!(await this.terms.solicitarAceite(versao))) return { kind: 'cancelado' };
          continue;
        }
        if (codigo === 'AUDIO_DUPLICATE' && !guardarCopia) {
          const existente = audioErrorDetails<{ existing_audio_id: string }>(err)?.existing_audio_id;
          const copia = await this.confirm.confirm({
            title: 'Áudio já enviado',
            message: `"${file.name}" já foi enviado nesta conversa. Abrir o existente ou guardar outra cópia?`,
            acceptLabel: 'Guardar cópia',
            rejectLabel: 'Abrir existente',
          });
          if (!copia) return existente ? { kind: 'abrir_existente', audioId: existente } : { kind: 'cancelado' };
          guardarCopia = true;
          continue;
        }
        return { kind: 'erro', message: mensagemErroEnvio(err) };
      }
    }
  }

  private async enviarUmaVez(file: File, conversationId: string | null, guardarCopia: boolean, onProgress?: (pct: number) => void) {
    const ultimo = await lastValueFrom(
      this.api.upload(file, conversationId, guardarCopia).pipe(
        tap((e) => {
          if (e.type === HttpEventType.UploadProgress && e.total) onProgress?.(Math.round((e.loaded / e.total) * 100));
        }),
        filter((e) => e.type === HttpEventType.Response),
      ),
    );
    const corpo = ultimo.type === HttpEventType.Response ? ultimo.body : null;
    if (!corpo?.data) throw new Error('Resposta vazia');
    return corpo.data;
  }

  get(id: string) {
    return firstValueFrom(this.api.get(id));
  }

  transcript(id: string, version: 'revised' | 'automatic' = 'revised') {
    return firstValueFrom(this.api.transcript(id, version));
  }

  /**
   * Reprocessa. Em áudio revisado o backend pede confirmação (409 CONFIRM_REPLACE_REVISED): pergunta
   * e repete com a escolha. Devolve null quando a pessoa desiste.
   */
  async retry(id: string): Promise<AudioEvidence | null> {
    try {
      return await firstValueFrom(this.api.retry(id));
    } catch (err) {
      if (audioErrorCode(err) !== 'CONFIRM_REPLACE_REVISED') throw err;
      const ok = await this.confirm.confirm({
        title: 'Reprocessar transcrição',
        message:
          'Este áudio já tem uma revisão concluída. A nova transcrição automática vai substituir a revisão (o texto revisado e os nomes dos falantes). Continuar?',
        acceptLabel: 'Substituir revisão',
        danger: true,
      });
      if (!ok) return null;
      return firstValueFrom(this.api.retry(id, true));
    }
  }
}
