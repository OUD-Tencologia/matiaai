import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, from, map, switchMap } from 'rxjs';
import { TemporaryUrl } from '@core/models';
import { BuilderData, DocumentTemplate } from './document-template.models';

interface Envelope<T> {
  success: boolean;
  data: T;
}

/** /api/document-templates (uploads em multipart/form-data). */
@Injectable({ providedIn: 'root' })
export class DocumentTemplateService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/document-templates`;

  list(): Observable<DocumentTemplate[]> {
    return this.http.get<Envelope<DocumentTemplate[]>>(this.base).pipe(map((r) => r.data ?? []));
  }

  upload(file: File, name?: string, isDefault = false): Observable<DocumentTemplate> {
    const form = new FormData();
    if (name?.trim()) form.append('name', name.trim());
    if (isDefault) form.append('is_default', 'true');
    form.append('file', file, file.name);
    return this.http.post<Envelope<DocumentTemplate>>(`${this.base}/upload`, form).pipe(map((r) => r.data));
  }

  createFromBuilder(data: Omit<BuilderData, 'has_logo'>, name: string, isDefault: boolean, logo?: File | null): Observable<DocumentTemplate> {
    const form = new FormData();
    form.append('data', JSON.stringify({ ...data, name, is_default: isDefault }));
    if (logo) form.append('logo', logo, logo.name);
    return this.http.post<Envelope<DocumentTemplate>>(`${this.base}/builder`, form).pipe(map((r) => r.data));
  }

  /** Renomear; no formulário guiado, também `data`, `logo` e `removeLogo`. */
  update(
    id: string,
    changes: { name?: string; data?: Omit<BuilderData, 'has_logo'>; logo?: File | null; removeLogo?: boolean },
  ): Observable<DocumentTemplate> {
    const form = new FormData();
    if (changes.name !== undefined) form.append('name', changes.name);
    if (changes.data) form.append('data', JSON.stringify(changes.data));
    if (changes.removeLogo) form.append('remove_logo', 'true');
    if (changes.logo) form.append('logo', changes.logo, changes.logo.name);
    return this.http.put<Envelope<DocumentTemplate>>(`${this.base}/${id}`, form).pipe(map((r) => r.data));
  }

  setDefault(id: string): Observable<DocumentTemplate> {
    return this.http.post<Envelope<DocumentTemplate>>(`${this.base}/${id}/default`, {}).pipe(map((r) => r.data));
  }

  duplicate(id: string): Observable<DocumentTemplate> {
    return this.http.post<Envelope<DocumentTemplate>>(`${this.base}/${id}/duplicate`, {}).pipe(map((r) => r.data));
  }

  fileUrl(id: string): Observable<TemporaryUrl> {
    return this.http.get<Envelope<TemporaryUrl>>(`${this.base}/${id}/file-url`).pipe(map((r) => r.data));
  }

  /**
   * Baixa o .docx para pré-visualizar. Usa fetch direto: a URL já é assinada pelo MinIO e o
   * interceptor do app colocaria o token da API (o S3 recusa duas formas de autenticação).
   */
  fetchFile(id: string): Observable<Blob> {
    return this.fileUrl(id).pipe(
      switchMap(({ url }) =>
        from(
          fetch(url).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.blob();
          }),
        ),
      ),
    );
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}

/** Mensagem amigável para os códigos de erro de templates. */
export function templateErrorMessage(err: unknown, fallback: string): string {
  const e = (err as { error?: { error?: { code?: string; message?: string } } })?.error?.error;
  switch (e?.code) {
    case 'TEMPLATE_INVALID_FORMAT':
      return 'O arquivo precisa ser um documento Word (.docx).';
    case 'TEMPLATE_PROTECTED':
      return 'O arquivo está protegido por senha ou é um .doc antigo. Abra no Word, tire a proteção e salve como .docx.';
    case 'TEMPLATE_MACRO_NOT_ALLOWED':
      return 'Arquivos com macros (.docm) não são aceitos. Salve como .docx comum.';
    case 'TEMPLATE_CORRUPTED':
      return 'Não foi possível ler o arquivo. Ele pode estar corrompido.';
    case 'TEMPLATE_NAME_TAKEN':
      return 'Você já tem um template com esse nome.';
    case 'FILE_TOO_LARGE':
    case 'UNSUPPORTED_MEDIA_TYPE':
    case 'ERR_1000':
      return e.message ?? fallback;
    default:
      return e?.message && e.code && !e.code.startsWith('ERR_') ? e.message : fallback;
  }
}
