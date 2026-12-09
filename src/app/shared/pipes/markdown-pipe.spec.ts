import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MarkdownPipe } from './markdown-pipe';

/** Renderiza como o chat: [innerHTML] com o pipe, para exercitar o sanitizador real do Angular. */
@Component({
  imports: [MarkdownPipe],
  template: `<div class="alvo" [innerHTML]="texto() | markdown"></div>`,
})
class Host {
  readonly texto = signal('');
}

function renderizar(texto: string): HTMLElement {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.texto.set(texto);
  fixture.detectChanges();
  return fixture.nativeElement.querySelector('.alvo') as HTMLElement;
}

/** Spec 005 — US3 (research R4): cargas conhecidas de XSS. */
const CARGAS: Record<string, string> = {
  script: 'antes <script>window.__xss = 1</script> depois',
  'img onerror': '<img src="x" onerror="window.__xss = 1">',
  'svg onload': '<svg onload="window.__xss = 1"><circle r="1"></circle></svg>',
  iframe: '<iframe src="javascript:window.__xss=1"></iframe>',
  'link markdown javascript:': '[clique](javascript:window.__xss=1)',
  'link html javascript:': '<a href="javascript:window.__xss=1">clique</a>',
  'link data:text/html': '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">clique</a>',
  object: '<object data="javascript:window.__xss=1"></object>',
  embed: '<embed src="javascript:window.__xss=1">',
  style: '<style>body { background: url("javascript:window.__xss=1") }</style><p style="background:red">texto</p>',
  form: '<form action="javascript:window.__xss=1"><input autofocus onfocus="window.__xss=1"><button>ok</button></form>',
};

describe('MarkdownPipe', () => {
  beforeEach(() => {
    (window as unknown as { __xss?: number }).__xss = undefined;
  });

  it('transforma markdown em HTML (string, sem desligar o sanitizador)', () => {
    const pipe = new MarkdownPipe();
    const html = pipe.transform('**negrito**');
    expect(typeof html).toBe('string');
    expect(html).toContain('<strong>negrito</strong>');
    expect(pipe.transform('')).toBe('');
  });

  for (const [nome, carga] of Object.entries(CARGAS)) {
    it(`não deixa conteúdo ativo: ${nome}`, () => {
      const el = renderizar(carga);
      expect(el.querySelector('script, iframe, object, embed, style, form, input, svg')).toBeNull();
      for (const no of Array.from(el.querySelectorAll('*'))) {
        for (const attr of Array.from(no.attributes)) {
          expect(attr.name.startsWith('on')).withContext(`${nome}: ${attr.name}`).toBeFalse();
          expect(attr.name).not.toBe('style');
        }
      }
      for (const a of Array.from(el.querySelectorAll('a'))) {
        const href = (a.getAttribute('href') ?? '').trim().toLowerCase();
        expect(href.startsWith('javascript:')).withContext(nome).toBeFalse();
        expect(href.startsWith('data:')).withContext(nome).toBeFalse();
      }
      expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
    });
  }

  it('mantém o markdown legítimo do chat', () => {
    const el = renderizar(
      [
        '# Título',
        '',
        '- item um',
        '- item dois',
        '',
        '**negrito** e *itálico*',
        '',
        '| Coluna | Valor |',
        '|:-------|------:|',
        '| a      | 1     |',
        '',
        '> citação',
        '',
        '```',
        'const x = 1;',
        '```',
        '',
        '[STJ](https://www.stj.jus.br)',
      ].join('\n'),
    );
    expect(el.querySelector('h1')?.textContent).toBe('Título');
    expect(el.querySelectorAll('ul li').length).toBe(2);
    expect(el.querySelector('strong')?.textContent).toBe('negrito');
    expect(el.querySelector('em')?.textContent).toBe('itálico');
    expect(el.querySelector('table th')).not.toBeNull();
    expect(el.querySelector('td')?.getAttribute('align')).toBe('left');
    expect(el.querySelector('blockquote')).not.toBeNull();
    expect(el.querySelector('pre code')?.textContent).toContain('const x = 1;');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('https://www.stj.jus.br');
  });
});
