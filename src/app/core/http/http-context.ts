import { HttpContextToken } from '@angular/common/http';

/**
 * Quando verdadeiro, o errorInterceptor não exibe notificação genérica para a requisição
 * (a tela trata o erro sozinha).
 */
export const SKIP_GLOBAL_ERROR = new HttpContextToken<boolean>(() => false);
