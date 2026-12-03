import { ConfirmationService, MessageService } from 'primeng/api';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { DocumentTemplate } from '../../data/document-template.models';
import { DocumentTemplateService } from '../../data/document-template.service';
import { TemplateUploadModal } from './template-upload-modal';

describe('TemplateUploadModal', () => {
  let service: jasmine.SpyObj<DocumentTemplateService>;
  let fixture: ComponentFixture<TemplateUploadModal> | null = null;

  const setup = () => {
    const f = TestBed.createComponent(TemplateUploadModal);
    f.componentRef.setInput('visible', true);
    f.detectChanges();
    fixture = f;
    return f;
  };

  // O diálogo vai para o <body>: fecha antes de destruir para não vazar para outros specs
  afterEach(() => {
    fixture?.componentInstance.visible.set(false);
    fixture?.detectChanges();
    fixture = null;
  });
  const escolher = (c: TemplateUploadModal, file: File) =>
    (c as unknown as { escolher(e: Event): void }).escolher({ target: { files: [file], value: '' } } as unknown as Event);

  beforeEach(async () => {
    service = jasmine.createSpyObj('DocumentTemplateService', ['upload']);
    await TestBed.configureTestingModule({
      imports: [TemplateUploadModal],
      providers: [provideNoopAnimations(), { provide: DocumentTemplateService, useValue: service }, MessageService, ConfirmationService],
    }).compileComponents();
  });

  it('sugere o nome a partir do arquivo e envia', () => {
    service.upload.and.returnValue(of({ id: 't1', name: 'Timbrado Silva' } as unknown as DocumentTemplate));
    const f = setup();
    const c = f.componentInstance;
    const criados: string[] = [];
    c.created.subscribe((t) => criados.push(t.id));
    escolher(c, new File(['x'], 'Timbrado_Silva.docx'));
    expect((c as unknown as { nome(): string }).nome()).toBe('Timbrado Silva');
    c.enviar();
    expect(service.upload).toHaveBeenCalledWith(jasmine.any(File), 'Timbrado Silva', false);
    expect(criados).toEqual(['t1']);
    expect(c.visible()).toBeFalse();
  });

  it('recusa extensão errada sem chamar a API', () => {
    const c = setup().componentInstance;
    escolher(c, new File(['x'], 'antigo.doc'));
    expect((c as unknown as { erroArquivo(): string | null }).erroArquivo()).toContain('.docx');
    c.enviar();
    expect(service.upload).not.toHaveBeenCalled();
  });

  it('erro da API mantém o modal aberto', () => {
    service.upload.and.returnValue(throwError(() => ({ status: 422, error: { error: { code: 'TEMPLATE_PROTECTED' } } })));
    const c = setup().componentInstance;
    escolher(c, new File(['x'], 'p.docx'));
    c.enviar();
    expect(c.visible()).toBeTrue();
  });
});
