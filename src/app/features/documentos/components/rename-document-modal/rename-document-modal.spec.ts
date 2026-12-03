import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { DocumentsLibraryService } from '../../data/documents-library.service';
import { RenameDocumentModal } from './rename-document-modal';

describe('RenameDocumentModal', () => {
  it('preenche com o título atual, não salva vazio/igual e emite o documento renomeado', async () => {
    const service = jasmine.createSpyObj<DocumentsLibraryService>('DocumentsLibraryService', ['rename']);
    service.rename.and.returnValue(of({ id: 'd1', title: 'Novo nome', filename: 'novo-nome.docx' } as any));
    await TestBed.configureTestingModule({
      imports: [RenameDocumentModal],
      providers: [provideNoopAnimations(), { provide: DocumentsLibraryService, useValue: service }, MessageService, ConfirmationService],
    }).compileComponents();
    const f = TestBed.createComponent(RenameDocumentModal);
    const c = f.componentInstance;
    f.componentRef.setInput('doc', { id: 'd1', title: 'Antigo' });
    c.visible.set(true);
    f.detectChanges();
    expect(c.titulo()).toBe('Antigo');

    c.salvar();
    c.titulo.set('   ');
    c.salvar();
    expect(service.rename).not.toHaveBeenCalled();

    const emitido = jasmine.createSpy('renamed');
    c.renamed.subscribe(emitido);
    c.titulo.set('  Novo nome ');
    c.salvar();
    expect(service.rename).toHaveBeenCalledWith('d1', 'Novo nome');
    expect(emitido).toHaveBeenCalledWith(jasmine.objectContaining({ filename: 'novo-nome.docx' }));
    expect(c.visible()).toBeFalse();
  });
});
