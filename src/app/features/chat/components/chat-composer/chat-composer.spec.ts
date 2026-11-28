import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChatComposer } from './chat-composer';

describe('ChatComposer', () => {
  let fixture: ComponentFixture<ChatComposer>;
  let component: ChatComposer;
  let sendButton: () => HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChatComposer] }).compileComponents();
    fixture = TestBed.createComponent(ChatComposer);
    component = fixture.componentInstance;
    fixture.detectChanges();
    sendButton = () => fixture.nativeElement.querySelector('app-button[icon="pi pi-send"] button');
  });

  it('desabilita o envio com o texto vazio', () => {
    expect(sendButton().disabled).toBeTrue();
  });

  it('emite send com texto e bloqueia enquanto aguarda a resposta', () => {
    const sent = jasmine.createSpy('send');
    component.send.subscribe(sent);

    component.text.set('Qual o prazo do recurso?');
    fixture.detectChanges();
    sendButton().click();
    expect(sent).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('sending', true);
    fixture.detectChanges();
    expect(sendButton().disabled).toBeTrue();
  });

  it('mostra um chip por documento anexado', () => {
    fixture.componentRef.setInput('attachments', [
      { document_id: '1', rag_document_id: 'r1', filename: 'contrato.pdf', status: 'completo' },
      { document_id: '', rag_document_id: '', filename: 'parecer.pdf', status: 'enviando' },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-attachment-chip').length).toBe(2);
  });
});
