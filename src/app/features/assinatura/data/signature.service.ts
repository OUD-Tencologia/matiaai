import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import { Signature, SignatureData } from './signature.models';

interface Envelope<T> {
  success: boolean;
  data: T;
}

/** /api/signature — uma assinatura por usuário (PUT em multipart/form-data). */
@Injectable({ providedIn: 'root' })
export class SignatureService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/signature`;

  /** A assinatura do usuário, ou null se ainda não cadastrou. */
  get(): Observable<Signature | null> {
    return this.http.get<Envelope<Signature | null>>(this.base).pipe(map((r) => r.data ?? null));
  }

  /** Cria ou atualiza; `image` troca a imagem (sem ela, a atual é mantida). */
  save(data: SignatureData, image?: File | null): Observable<Signature> {
    const form = new FormData();
    form.append('data', JSON.stringify(data));
    if (image) form.append('image', image, image.name);
    return this.http.put<Envelope<Signature>>(this.base, form).pipe(map((r) => r.data));
  }

  removeImage(): Observable<Signature> {
    return this.http.delete<Envelope<Signature>>(`${this.base}/image`).pipe(map((r) => r.data));
  }

  remove(): Observable<void> {
    return this.http.delete<void>(this.base);
  }

  /** Preferência "não perguntar antes de gerar" (vem de /api/profile/me). */
  skipConfirmation(): Observable<boolean> {
    return this.http
      .get<{ docx_skip_confirmation?: boolean }>(`${environment.apiUrl}/api/profile/me`)
      .pipe(map((p) => !!p?.docx_skip_confirmation));
  }

  setSkipConfirmation(skip: boolean): Observable<boolean> {
    return this.http
      .patch<Envelope<{ skip_confirmation: boolean }>>(`${environment.apiUrl}/api/profile/me/document-preferences`, { skip_confirmation: skip })
      .pipe(map((r) => !!r.data?.skip_confirmation));
  }
}

/** Mensagem amigável para os erros da assinatura. */
export function signatureErrorMessage(err: unknown, fallback: string): string {
  const e = (err as { error?: { error?: { code?: string; message?: string } } })?.error?.error;
  switch (e?.code) {
    case 'SIGNATURE_INVALID_OAB':
      return 'Número de OAB inválido: use de 1 a 7 dígitos, com uma letra opcional no fim (ex.: 12345A).';
    case 'COMPANY_SUSPENDED':
      return e.message ?? 'O acesso da sua empresa está suspenso.';
    case 'FILE_TOO_LARGE':
      return 'A imagem passa do limite de 1 MB.';
    case 'UNSUPPORTED_MEDIA_TYPE':
    case 'ERR_1000':
      return e.message ?? fallback;
    default:
      return fallback;
  }
}
