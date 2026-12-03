import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { environment } from '@env/environment';
import { SnippetContextService } from '@core/snippets/snippet-context.service';
import { SnippetItem, SnippetLookupService } from './snippet-lookup.service';

const s = (id: string, title: string, kind: SnippetItem['kind'] = 'snippet', extra: Partial<SnippetItem> = {}): SnippetItem => ({
  id, title, kind, category: 'Fechos', content: `{nome} – ${title}`, is_platform: true, sort_order: 0, ...extra,
});

describe('SnippetLookupService', () => {
  let service: SnippetLookupService;
  let http: HttpTestingController;
  const ITENS = [
    s('1', 'Termos em que, pede deferimento'),
    s('2', 'Qualificação – Estado de MT', 'snippet', { category: 'Qualificações', is_platform: false }),
    s('3', 'Gerar contestação', 'shortcut', { sort_order: 10 }),
    s('4', 'Gerar recurso', 'shortcut', { sort_order: 20 }),
    s('5', 'Meu atalho', 'shortcut', { is_platform: false, sort_order: 99 }),
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SnippetContextService, useValue: { load: () => of({ nome: 'Ana Souza', oab: '1/SP' }) } },
      ],
    });
    service = TestBed.inject(SnippetLookupService);
    http = TestBed.inject(HttpTestingController);
    service.ensureLoaded();
    http.expectOne(`${environment.apiUrl}/api/text-snippets`).flush({ success: true, data: ITENS });
  });
  afterEach(() => http.verify());

  it('carrega uma vez; ensureLoaded não repete a requisição', () => {
    expect(service.loaded()).toBeTrue();
    service.ensureLoaded();
    http.expectNone(`${environment.apiUrl}/api/text-snippets`);
  });

  it('busca: começa com > palavra começa com > contém; textos antes de atalhos', () => {
    expect(service.search('estado').map((x) => x.id)).toEqual(['2']);
    expect(service.search('ger').map((x) => x.id)).toEqual(['3', '4']);
    expect(service.search('quali').map((x) => x.id)).toEqual(['2']);
    expect(service.search('').length).toBe(5);
    expect(service.search('').slice(0, 2).every((x) => x.kind === 'snippet')).toBeTrue();
    expect(service.search('zzz')).toEqual([]);
  });

  it('atalhos: meus primeiro, depois os da plataforma por ordem', () => {
    expect(service.shortcuts().map((x) => x.id)).toEqual(['5', '3', '4']);
  });

  it('render preenche as variáveis', () => {
    expect(service.render(ITENS[0])).toBe('Ana Souza – Termos em que, pede deferimento');
  });
});
