import { ConfirmationService, MessageService } from 'primeng/api';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DocumentSuggestion } from '@core/models';
import { GeneratedDocumentService } from '../../data/generated-document.service';
import { DocxGenerateDialog, mensagemDeErro } from './docx-generate-dialog';

const SUGESTAO: DocumentSuggestion = {
  candidates: [
    { message_id: 'm2', excerpt: 'CONTESTAÇÃO ...', legal_doc_type: 'contestacao', created_at: '2026-12-03' },
    { message_id: 'm1', excerpt: 'O prazo é ...', legal_doc_type: null, created_at: '2026-12-02' },
  ],
  selected_message_id: 'm2',
  suggested_title: 'Contestação – Processo 0001234-56.2024.8.11.0041',
  templates: [],
  default_template_id: null,
  has_signature: false,
  skip_confirmation: false,
};

describe('DocxGenerateDialog', () => {
  let fixture: ComponentFixture<DocxGenerateDialog>;
  let component: DocxGenerateDialog;
  let service: jasmine.SpyObj<GeneratedDocumentService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj('GeneratedDocumentService', ['generate', 'suggestion', 'setSkipConfirmation']);
    service.generate.and.returnValue(of({ document: { id: 'd1' } as never, download_url: 'u' }));
    service.setSkipConfirmation.and.returnValue(of({ skip_confirmation: true }));
    service.suggestion.and.returnValue(of({ ...SUGESTAO, suggested_title: 'Outro título' }));
    await TestBed.configureTestingModule({
      imports: [DocxGenerateDialog],
      providers: [provideNoopAnimations(), provideRouter([]), { provide: GeneratedDocumentService, useValue: service }, MessageService, ConfirmationService],
    }).compileComponents();
    fixture = TestBed.createComponent(DocxGenerateDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('conversationId', 'c1');
    fixture.componentRef.setInput('suggestion', SUGESTAO);
    fixture.detectChanges();
  });

  it('preenche com a sugestão: título, resposta, Modelo MATIA e assinatura desligada sem cadastro', () => {
    const c = component as unknown as Record<string, () => unknown>;
    expect(c['titulo']()).toBe(SUGESTAO.suggested_title);
    expect(c['mensagemId']()).toBe('m2');
    expect(c['template']()).toBe('__matia__');
    expect(c['incluirAssinatura']()).toBeFalse();
  });

  it('gera com o título editado e template_id null, e emite o resultado', () => {
    const emitido = jasmine.createSpy('generated');
    component.generated.subscribe(emitido);
    component.visible.set(true);
    (component as unknown as { editarTitulo(v: string): void }).editarTitulo('  Minha defesa  ');
    component.gerar();
    expect(service.generate).toHaveBeenCalledWith({
      conversation_id: 'c1',
      message_id: 'm2',
      title: 'Minha defesa',
      template_id: null,
      include_signature: false,
    });
    expect(emitido).toHaveBeenCalled();
    expect(component.visible()).toBeFalse();
    expect(service.setSkipConfirmation).not.toHaveBeenCalled();
  });

  it('"não perguntar novamente" salva a preferência ao gerar', () => {
    (component as unknown as { naoPerguntar: { set(v: boolean): void } }).naoPerguntar.set(true);
    component.gerar();
    expect(service.setSkipConfirmation).toHaveBeenCalledWith(true);
  });

  it('trocar a resposta atualiza o título sugerido, mas não sobrescreve um título editado', () => {
    const c = component as unknown as { trocarResposta(id: string): void; editarTitulo(v: string): void; titulo(): string };
    c.trocarResposta('m1');
    expect(service.suggestion).toHaveBeenCalledWith('c1', 'm1');
    expect(c.titulo()).toBe('Outro título');
    c.editarTitulo('Meu título');
    c.trocarResposta('m2');
    expect(c.titulo()).toBe('Meu título');
  });

  it('não gera com título vazio', () => {
    (component as unknown as { editarTitulo(v: string): void }).editarTitulo('   ');
    component.gerar();
    expect(service.generate).not.toHaveBeenCalled();
  });

  it('traduz os códigos de erro do backend', () => {
    expect(mensagemDeErro({ error: { error: { code: 'NO_DOCUMENT_CONTENT' } } })).toContain('ainda não tem uma resposta');
    expect(mensagemDeErro({})).toContain('Tente novamente');
  });
});
