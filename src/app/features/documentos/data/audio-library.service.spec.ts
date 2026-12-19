import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AudioLibraryService } from './audio-library.service';

describe('AudioLibraryService (spec 007, T045)', () => {
  let service: AudioLibraryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AudioLibraryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista com busca, status e paginação, lendo o total do meta', () => {
    let pagina: unknown;
    service.list({ q: ' ligação ', status: 'revisado' }, 2, 20).subscribe((p) => (pagina = p));
    const req = http.expectOne((r) => r.url.endsWith('/api/audio-evidence/'));
    expect(req.request.params.get('q')).toBe('ligação');
    expect(req.request.params.get('status')).toBe('revisado');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('per_page')).toBe('20');
    req.flush({ success: true, data: [{ id: 'a1' }], meta: { page: 2, limit: 20, total: 21, totalPages: 2 } });
    expect(pagina).toEqual({ items: [{ id: 'a1' } as never], total: 21, page: 2, totalPages: 2 });
  });

  it('sem filtros não manda q nem status', () => {
    service.list({}).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/api/audio-evidence/'));
    expect(req.request.params.has('q')).toBeFalse();
    expect(req.request.params.has('status')).toBeFalse();
    req.flush({ success: true, data: [] });
  });

  it('excluir chama DELETE /:id', () => {
    service.remove('a1').subscribe();
    http.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/api/audio-evidence/a1')).flush(null, { status: 204, statusText: 'No Content' });
  });

  it('abrir leva à conversa de origem com o painel do áudio', () => {
    expect(service.chatLink({ id: 'a1', conversation_id: 'c1' })).toEqual({
      commands: ['/matia/chat'],
      queryParams: { conversation: 'c1', audio: 'a1' },
    });
  });
});
