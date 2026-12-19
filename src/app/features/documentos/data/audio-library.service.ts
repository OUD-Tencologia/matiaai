import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { AudioEvidenceApi, AudioListPage } from '@core/audio/audio-evidence-api.service';
import { AudioEvidenceListItem, AudioStatus } from '@core/models';
import { saveFromUrl } from '@shared/utils/save-from-url';
import { Observable, map } from 'rxjs';

export interface AudioLibraryFilters {
  q?: string | null;
  status?: AudioStatus | 'pending' | null;
}

/** Aba "Áudios" de Meus Documentos (spec 007, T045): lista, baixar original e excluir. */
@Injectable({ providedIn: 'root' })
export class AudioLibraryService {
  private readonly api = inject(AudioEvidenceApi);
  private readonly document = inject(DOCUMENT);

  list(filters: AudioLibraryFilters, page = 1, perPage = 20): Observable<AudioListPage> {
    return this.api.list({ q: filters.q, status: filters.status, page, perPage });
  }

  /** Baixa o arquivo original (URL temporária) com o nome enviado. */
  downloadOriginal(a: Pick<AudioEvidenceListItem, 'id' | 'original_name'>): Observable<void> {
    return this.api.originalUrl(a.id).pipe(map((r) => saveFromUrl(this.document, r.url, a.original_name)));
  }

  remove(id: string): Observable<void> {
    return this.api.remove(id);
  }

  /** Rota do chat com a conversa de origem e o painel do áudio aberto. */
  chatLink(a: Pick<AudioEvidenceListItem, 'id' | 'conversation_id'>): { commands: string[]; queryParams: Record<string, string> } {
    return { commands: ['/matia/chat'], queryParams: { conversation: a.conversation_id, audio: a.id } };
  }
}
