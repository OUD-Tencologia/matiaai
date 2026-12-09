import { Pipe, PipeTransform } from '@angular/core';
import { marked } from 'marked';

marked.setOptions({ breaks: true, gfm: true });

/** Esquemas de link aceitos (spec 005, FR-011); links relativos e âncoras também ficam. */
const LINK_PERMITIDO = /^(https?:|mailto:|#|\/(?!\/))/i;

/**
 * Remove o `href` de links com esquema fora de http, https e mailto (ex.: `data:`, `vbscript:`). O
 * sanitizador do Angular já tira `javascript:`, mas aceita outros esquemas. O DOMParser não executa script
 * nem carrega recurso.
 */
function semLinksPerigosos(html: string): string {
  if (!html.includes('<a') || typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    const href = (a.getAttribute('href') ?? '').trim();
    if (!LINK_PERMITIDO.test(href)) a.removeAttribute('href');
  }
  return doc.body.innerHTML;
}

/**
 * Markdown → HTML para `[innerHTML]` (mensagens do chat).
 *
 * Spec 005 (research R4): devolve uma string comum, e o `[innerHTML]` aplica o sanitizador do Angular, que
 * remove scripts, iframes, atributos de evento, `style` e links `javascript:`. Nunca usar
 * `bypassSecurityTrustHtml` aqui: o texto vem do usuário e do motor de IA (que pode ser induzido por um
 * documento enviado).
 */
@Pipe({
  name: 'markdown',
  standalone: true,
})
export class MarkdownPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';
    return semLinksPerigosos(marked.parse(value, { async: false }));
  }
}
