import { ValidationErrors } from '@angular/forms';

/** Mensagens padrão (pt-BR) por validador. Pode ser sobrescrito por campo via `errorMessages`. */
export const DEFAULT_VALIDATION_MESSAGES: Record<string, (error: any) => string> = {
  required: () => 'Campo obrigatório.',
  email: () => 'Informe um e-mail válido.',
  minlength: (e) => `Informe no mínimo ${e.requiredLength} caracteres.`,
  maxlength: (e) => `Informe no máximo ${e.requiredLength} caracteres.`,
  min: (e) => `O valor mínimo é ${e.min}.`,
  max: (e) => `O valor máximo é ${e.max}.`,
  pattern: () => 'Formato inválido.',
  cpf: () => 'CPF inválido.',
  cnpj: () => 'CNPJ inválido.',
  mismatch: () => 'Os valores não coincidem.',
};

export function firstErrorMessage(
  errors: ValidationErrors | null | undefined,
  overrides: Record<string, string> = {},
): string | null {
  if (!errors) return null;
  const key = Object.keys(errors)[0];
  if (!key) return null;
  if (overrides[key]) return overrides[key];
  const fn = DEFAULT_VALIDATION_MESSAGES[key];
  return fn ? fn(errors[key]) : 'Valor inválido.';
}
