import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { NotificationService } from '@core/notification/notification.service';
import { catchError, throwError } from 'rxjs';
import { SKIP_GLOBAL_ERROR } from './http-context';
import { serverMessage } from './server-message';

/**
 * Tratamento centralizado de erros HTTP genéricos (spec 002 — FR-004).
 * - 0 / 403 / 429 / 5xx → notificação única aqui. No 429, a mensagem do servidor (traz o tempo de espera; spec 004).
 * - 400 / 404 / 409 / 422 → mensagem de negócio fica com a tela.
 * - 401 → tratado pelo authInterceptor (refresh e, se falhar, sessão expirada).
 * O erro sempre continua sendo propagado para quem fez a chamada.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotificationService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && !req.context.get(SKIP_GLOBAL_ERROR)) {
        if (error.status === 0) {
          notify.error('Sem conexão com o servidor.');
        } else if (error.status === 403) {
          notify.error('Você não tem permissão para esta ação.');
        } else if (error.status === 429) {
          notify.warn(serverMessage(error) ?? 'Muitas tentativas. Aguarde alguns instantes.');
        } else if (error.status >= 500) {
          notify.error('Erro interno. Tente novamente.');
        }
      }
      return throwError(() => error);
    }),
  );
};
