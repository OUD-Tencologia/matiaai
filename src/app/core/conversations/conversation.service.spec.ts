import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ConversationService } from './conversation.service';

describe('ConversationService', () => {
  let service: ConversationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ConversationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envia busca e filtro de favoritas na listagem', () => {
    service.listMyConversations(2, 10, { q: ' icms ', favoritas: true }).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/api/conversations/me'));
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('q')).toBe('icms');
    expect(req.request.params.get('favoritas')).toBe('true');
    req.flush({ success: true, data: { data: [], total: 0, page: 2, limit: 10, totalPages: 0 } });
  });

  it('atualizarMenu preenche recentes e favoritas', () => {
    const conversa = { id: 'c1', title: 'ICMS', is_favorite: true };
    service.atualizarMenu();
    const reqs = http.match((r) => r.url.endsWith('/api/conversations/me'));
    expect(reqs.length).toBe(2);
    reqs.forEach((r) => r.flush({ success: true, data: { data: [conversa] } }));
    expect(service.recentes().map((c) => c.id)).toEqual(['c1']);
    expect(service.favoritas().map((c) => c.id)).toEqual(['c1']);
  });

  it('favoritar faz PUT só com o campo alterado e atualiza o menu', () => {
    service.update('c1', { is_favorite: true }).subscribe();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/conversations/c1'));
    expect(put.request.body).toEqual({ is_favorite: true });
    put.flush({ success: true, data: { id: 'c1' } });
    http.match((r) => r.url.endsWith('/api/conversations/me')).forEach((r) => r.flush({ data: { data: [] } }));
  });
});
