import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmService } from '@core/confirm/confirm.service';
import { MessageService } from 'primeng/api';
import { AudioEvidence } from '@core/models';
import { AudioAnalysisPanel } from './audio-analysis';

const AUDIO = { id: 'a1', status: 'revisado', analyses: [] as AudioEvidence['analyses'] } as AudioEvidence;
const PRONTA = { id: 'n1', objective: null, status: 'pronta', created_at: '2026-12-19T10:00:00Z', completed_at: null, based_on_revision: 2 };

describe('AudioAnalysisPanel (spec 007, T063)', () => {
  let fixture: ComponentFixture<AudioAnalysisPanel>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AudioAnalysisPanel],
      providers: [provideHttpClient(), provideHttpClientTesting(), MessageService, { provide: ConfirmService, useValue: { confirmDelete: () => Promise.resolve(true) } }],
    }).compileComponents();
    fixture = TestBed.createComponent(AudioAnalysisPanel);
    fixture.componentRef.setInput('audio', { ...AUDIO, analyses: [PRONTA] });
    fixture.detectChanges();
    http = TestBed.inject(HttpTestingController);
  });

  it('"Analisar este áudio" envia o objetivo e mostra a análise "Gerando…"', async () => {
    fixture.componentInstance['objetivo'].set('  provar o pagamento ');
    const p = fixture.componentInstance.pedir();
    const req = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/api/audio-evidence/a1/analyses'));
    expect(req.request.body).toEqual({ objective: 'provar o pagamento' });
    req.flush({ success: true, data: { ...PRONTA, id: 'n2', status: 'gerando', objective: 'provar o pagamento' } });
    await p;
    fixture.detectChanges();
    expect(el().textContent).toContain('Gerando…');
    expect(el().textContent).toContain('provar o pagamento');
  });

  it('abre a pronta: aviso em destaque, fatos com minutagem clicável e selo de confirmação', async () => {
    const tocar = jasmine.createSpy('seek');
    fixture.componentInstance.seek.subscribe(tocar);
    const p = fixture.componentInstance.abrir(PRONTA as never);
    http.expectOne((r) => r.url.endsWith('/api/audio-evidence/a1/analyses/n1')).flush({
      success: true,
      data: {
        ...PRONTA,
        failure_message: null,
        result: {
          summary: 'O devedor confirma o pagamento.',
          facts: [
            { text: 'Afirma ter pago em março', timestamp_ms: 130_000, timestamp_label: '00:02:10', confirmed: true },
            { text: 'Fala em acordo', timestamp_ms: 400_000, timestamp_label: '00:06:40', confirmed: false },
          ],
          legal_basis: 'Art. 320 do CC.',
          legal_basis_insufficient: false,
          attention_points: ['Licitude da gravação (STF Tema 237)'],
          next_steps: [],
          disclaimer: 'A IA não decide: a análise é um apoio.',
        },
      },
    });
    await p;
    fixture.detectChanges();
    expect(el().querySelector('.analysis__disclaimer')!.textContent).toContain('A IA não decide');
    expect(el().textContent).toContain('confirmada');
    expect(el().textContent).toContain('minutagem não confirmada');
    (el().querySelector('.analysis__ts button') as HTMLButtonElement).click();
    expect(tocar).toHaveBeenCalledWith(130_000);
  });

  it('excluir remove da lista', async () => {
    const p = fixture.componentInstance['excluir'](PRONTA as never);
    await new Promise((r) => setTimeout(r));
    http.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/analyses/n1')).flush(null, { status: 204, statusText: 'No Content' });
    await p;
    expect(fixture.componentInstance['analises']().length).toBe(0);
  });
});
