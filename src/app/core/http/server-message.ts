import { HttpErrorResponse } from '@angular/common/http';

/**
 * Mensagem de erro enviada pelo backend. O envelope padrão é `{ success: false, error: { message } }`;
 * aceita também `{ message }` (respostas antigas). Devolve undefined se não houver texto.
 */
export function serverMessage(error: unknown): string | undefined {
  if (!(error instanceof HttpErrorResponse)) return undefined;
  const corpo = error.error as { error?: { message?: unknown }; message?: unknown } | null;
  const texto = corpo?.error?.message ?? corpo?.message;
  return typeof texto === 'string' && texto.trim() ? texto : undefined;
}
