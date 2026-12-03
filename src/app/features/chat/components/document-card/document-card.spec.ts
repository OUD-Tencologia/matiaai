import { ConfirmationService, MessageService } from 'primeng/api';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { GeneratedDocument } from '@core/models';
import { GeneratedDocumentService } from '../../data/generated-document.service';
import { DocumentCard } from './document-card';

const DOC: GeneratedDocument = {
  id: 'd1',
  title: 'Contestação – Processo 0001234-56.2024.8.11.0041',
  filename: 'contestacao.docx',
  legal_doc_type: 'contestacao',
  template_id: null,
  template_name_snapshot: 'Modelo MATIA',
  included_signature: false,
  conversation_id: 'c1',
  source_message_id: 'm1',
  file_size: 100,
  created_at: '2026-12-03T10:00:00Z',
};

describe('DocumentCard', () => {
  let fixture: ComponentFixture<DocumentCard>;
  let service: jasmine.SpyObj<GeneratedDocumentService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj('GeneratedDocumentService', ['downloadUrl', 'saveFromUrl']);
    service.downloadUrl.and.returnValue(of({ url: 'http://nova', expires_at: 'x' }));
    await TestBed.configureTestingModule({
      imports: [DocumentCard],
      providers: [{ provide: GeneratedDocumentService, useValue: service }, MessageService, ConfirmationService],
    }).compileComponents();
    fixture = TestBed.createComponent(DocumentCard);
    fixture.componentRef.setInput('document', DOC);
    fixture.detectChanges();
  });

  it('mostra o título, o tipo de peça e o modelo', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain(DOC.title);
    expect(el.querySelector('app-badge')?.textContent).toContain('Contestação');
    expect(el.textContent).toContain('Modelo MATIA');
  });

  it('baixar pede uma URL nova e baixa com o nome do arquivo', () => {
    (fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement).click();
    expect(service.downloadUrl).toHaveBeenCalledWith('d1');
    expect(service.saveFromUrl).toHaveBeenCalledWith('http://nova', DOC);
  });
});
