import { ConfirmationService, MessageService } from 'primeng/api';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmService } from '@core/confirm/confirm.service';
import { DocumentTemplate } from '../../data/document-template.models';
import { DocumentTemplateService } from '../../data/document-template.service';
import { TemplatesList } from './templates-list';

const T = (id: string, extra: Partial<DocumentTemplate> = {}): DocumentTemplate => ({
  id,
  name: `Template ${id}`,
  source: 'upload',
  original_filename: `${id}.docx`,
  file_size: 1,
  has_content_marker: false,
  builder_data: null,
  logo_url: null,
  is_default: false,
  created_at: '2026-12-03',
  updated_at: '2026-12-03',
  ...extra,
});

describe('TemplatesList', () => {
  let service: jasmine.SpyObj<DocumentTemplateService>;
  let confirm: jasmine.SpyObj<ConfirmService>;

  const setup = async (lista: DocumentTemplate[]) => {
    service = jasmine.createSpyObj('DocumentTemplateService', ['list', 'setDefault', 'duplicate', 'remove', 'update', 'fetchFile']);
    service.list.and.returnValue(of(lista));
    confirm = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    await TestBed.configureTestingModule({
      imports: [TemplatesList],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: DocumentTemplateService, useValue: service },
        { provide: ConfirmService, useValue: confirm },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    const f = TestBed.createComponent(TemplatesList);
    f.detectChanges();
    return f;
  };

  it('sem templates mostra o estado vazio explicando o Modelo MATIA', async () => {
    const f = await setup([]);
    expect(f.nativeElement.textContent).toContain('Modelo MATIA');
  });

  it('lista os cards com a etiqueta Padrão', async () => {
    const f = await setup([T('a', { is_default: true }), T('b')]);
    expect(f.nativeElement.querySelectorAll('app-template-card').length).toBe(2);
    expect(f.nativeElement.textContent).toContain('Padrão');
  });

  it('tornar padrão chama a API e recarrega', async () => {
    const f = await setup([T('a')]);
    service.setDefault.and.returnValue(of(T('a', { is_default: true })));
    f.componentInstance.acao(T('a'), 'default');
    expect(service.setDefault).toHaveBeenCalledWith('a');
    expect(service.list).toHaveBeenCalledTimes(2);
  });

  it('excluir só depois de confirmar', async () => {
    const f = await setup([T('a'), T('b')]);
    service.remove.and.returnValue(of(void 0));
    confirm.confirmDelete.and.resolveTo(false);
    f.componentInstance.acao(T('a'), 'delete');
    await Promise.resolve();
    expect(service.remove).not.toHaveBeenCalled();
    confirm.confirmDelete.and.resolveTo(true);
    f.componentInstance.acao(T('a'), 'delete');
    await new Promise((r) => setTimeout(r));
    expect(service.remove).toHaveBeenCalledWith('a');
    expect(f.componentInstance.templates().map((t) => t.id)).toEqual(['b']);
  });

  it('renomear envia só o nome', async () => {
    const f = await setup([T('a')]);
    service.update.and.returnValue(of(T('a', { name: 'Novo' })));
    const c = f.componentInstance;
    c.acao(T('a'), 'rename');
    c.novoNome.set('Novo');
    c.salvarNome();
    expect(service.update).toHaveBeenCalledWith('a', { name: 'Novo' });
    expect(c.templates()[0].name).toBe('Novo');
  });
});
