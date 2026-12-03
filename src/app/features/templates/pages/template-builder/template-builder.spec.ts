import { ConfirmationService, MessageService } from 'primeng/api';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DocumentTemplate } from '../../data/document-template.models';
import { DocumentTemplateService } from '../../data/document-template.service';
import { TemplateBuilder } from './template-builder';

const EXISTENTE: DocumentTemplate = {
  id: 't1',
  name: 'Meu timbre',
  source: 'builder',
  original_filename: null,
  file_size: 1,
  has_content_marker: false,
  builder_data: { layout: 'side_band', office_name: 'Silva', primary_color: '#112233', has_logo: true },
  logo_url: 'http://minio/logo.png',
  is_default: true,
  created_at: '',
  updated_at: '',
};

describe('TemplateBuilder', () => {
  let service: jasmine.SpyObj<DocumentTemplateService>;

  const setup = async (id: string | null) => {
    service = jasmine.createSpyObj('DocumentTemplateService', ['list', 'createFromBuilder', 'update']);
    service.list.and.returnValue(of([EXISTENTE]));
    service.createFromBuilder.and.returnValue(of(EXISTENTE));
    service.update.and.returnValue(of(EXISTENTE));
    await TestBed.configureTestingModule({
      imports: [TemplateBuilder],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } } },
        { provide: DocumentTemplateService, useValue: service },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const f = TestBed.createComponent(TemplateBuilder);
    f.detectChanges();
    return f.componentInstance;
  };

  it('novo: valida nome do escritório, e-mail e cor antes de salvar', async () => {
    const c = await setup(null);
    expect(c.valido()).toBeFalse();
    c.campo('office_name', 'Silva Adv');
    c.campo('email', 'invalido');
    expect(c.erros()['email']).toBeTruthy();
    c.campo('email', 'a@b.com');
    c.campo('primary_color', 'azul');
    expect(c.valido()).toBeFalse();
    c.campo('primary_color', '#1e3a5f');
    expect(c.valido()).toBeTrue();
  });

  it('novo: salva com nome do escritório quando o nome do template fica vazio', async () => {
    const c = await setup(null);
    c.campo('office_name', '  Silva  Adv ');
    c.campo('tagline', '   ');
    c.salvar();
    const [data, nome, padrao, logo] = service.createFromBuilder.calls.mostRecent().args;
    expect(nome).toBe('Silva  Adv');
    expect(padrao).toBeFalse();
    expect(logo).toBeNull();
    expect(data).toEqual(jasmine.objectContaining({ office_name: 'Silva  Adv', tagline: undefined, primary_color: '#1E3A5F', heading_font: 'Georgia', body_font: 'Arial' }));
    expect(data as object).not.toEqual(jasmine.objectContaining({ has_logo: jasmine.anything() }));
  });

  it('novo layout e fontes escolhidas vão para a API', async () => {
    const c = await setup(null);
    c.campo('office_name', 'Silva');
    c.campo('layout', 'footer_band');
    c.campo('heading_font', 'Garamond');
    c.campo('body_font', 'Times New Roman');
    c.salvar();
    const [data] = service.createFromBuilder.calls.mostRecent().args;
    expect(data).toEqual(jasmine.objectContaining({ layout: 'footer_band', heading_font: 'Garamond', body_font: 'Times New Roman' }));
  });

  it('mostra os cinco layouts para escolher', async () => {
    await setup(null);
    const f = TestBed.createComponent(TemplateBuilder);
    f.detectChanges();
    const labels = Array.from((f.nativeElement as HTMLElement).querySelectorAll('.layout__label')).map((e) => e.textContent?.trim());
    expect(labels).toEqual(['Cabeçalho clássico', 'Faixa lateral', 'Centralizado', 'Faixa superior', 'Rodapé destacado']);
  });

  it('editar: carrega os dados e envia update; remover logo manda remove_logo', async () => {
    const c = await setup('t1');
    expect(c.editando()).toBeTrue();
    expect(c.dados().office_name).toBe('Silva');
    expect(c.logoUrl()).toBe('http://minio/logo.png');
    (c as unknown as { tirarLogo(): void }).tirarLogo();
    c.salvar();
    expect(service.update).toHaveBeenCalledWith('t1', jasmine.objectContaining({ name: 'Meu timbre', removeLogo: true, logo: null }));
  });
});
