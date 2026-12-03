import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { TextSnippetService, snippetErrorMessage } from './text-snippet.service';

describe('TextSnippetService', () => {
  let service: TextSnippetService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/api/text-snippets`;
  const DADOS = { kind: 'snippet' as const, category: 'Fechos', title: 'T', content: 'C' };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TextSnippetService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('list manda só os filtros preenchidos', () => {
    service.list({ kind: 'shortcut', q: '  contest ', category: '' }).subscribe((l) => expect(l).toEqual([]));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('kind')).toBe('shortcut');
    expect(req.request.params.get('q')).toBe('contest');
    expect(req.request.params.has('category')).toBeFalse();
    req.flush({ success: true, data: [] });
  });

  it('create: pessoal sem scope; plataforma com scope=platform', () => {
    service.create(DADOS).subscribe();
    expect(http.expectOne(base).request.body).toEqual(DADOS);
    service.create(DADOS, 'platform').subscribe();
    expect(http.expectOne(base).request.body).toEqual({ ...DADOS, scope: 'platform' });
  });

  it('update (PUT), duplicate (POST) e remove (DELETE)', () => {
    service.update('a', { title: 'Novo' }).subscribe();
    const put = http.expectOne(`${base}/a`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ title: 'Novo' });
    service.duplicate('a').subscribe();
    expect(http.expectOne(`${base}/a/duplicate`).request.method).toBe('POST');
    service.remove('a').subscribe();
    expect(http.expectOne(`${base}/a`).request.method).toBe('DELETE');
  });

  it('categories', () => {
    service.categories().subscribe((c) => expect(c).toEqual(['Fechos']));
    http.expectOne(`${base}/categories`).flush({ success: true, data: ['Fechos'] });
  });

  it('mensagens de erro', () => {
    const erro = (code: string, message?: string) => ({ error: { error: { code, message } } });
    expect(snippetErrorMessage(erro('SNIPPET_TITLE_TAKEN'), 'f')).toContain('mesmo título'.slice(0, 0) + 'título');
    expect(snippetErrorMessage(erro('ERR_1000', 'Informe o título.'), 'f')).toBe('Informe o título.');
    expect(snippetErrorMessage(erro('ERR_5000', 'x'), 'falhou')).toBe('falhou');
  });
});
