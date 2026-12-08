import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Subject, of, throwError } from 'rxjs';
import { ChatService } from '../../data/chat.service';
import { DocumentService } from '../../data/document.service';
import { ChatResponse, PendingSend } from '../../data/chat.models';
import { Chat } from './chat';

/** Spec 003 (US1): uma chave por envio do usuário, a mesma em qualquer reenvio desse envio. */
describe('Chat — chave de idempotência por envio', () => {
  let chat: Chat;
  let ask: jasmine.Spy;
  let upload: jasmine.Spy;

  const resposta = (answer: string): ChatResponse => ({
    answer,
    sources: [],
    interaction_id: 'int-1',
    conversation_id: 'conv-1',
    message_id: 'msg-1',
    operation: { id: 'op-1', status: 'completed', replayed: false },
  });
  const falha = () =>
    throwError(() => new HttpErrorResponse({ status: 504, error: { error: { code: 'OPERATION_UNCERTAIN', message: 'Sem confirmação.' } } }));

  beforeEach(() => {
    ask = jasmine.createSpy('ask');
    upload = jasmine.createSpy('upload');
    TestBed.configureTestingModule({
      imports: [Chat],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), MessageService, ConfirmationService, { provide: ChatService, useValue: { ask } }, { provide: DocumentService, useValue: { upload, ask: jasmine.createSpy('askDoc') } }],
    });
    chat = TestBed.createComponent(Chat).componentInstance;
  });

  const enviar = (texto: string) => {
    chat.pergunta.set(texto);
    chat.enviarPergunta();
  };
  const chaveDaChamada = (i: number) => (ask.calls.argsFor(i)[0] as { idempotencyKey: string }).idempotencyKey;

  it('envia uma chave de 32 hex; texto idêntico enviado de novo usa chave nova', () => {
    ask.and.returnValue(of(resposta('ok')));
    enviar('Qual o prazo da contestação?');
    enviar('Qual o prazo da contestação?');
    expect(ask).toHaveBeenCalledTimes(2);
    expect(chaveDaChamada(0)).toMatch(/^[0-9a-f]{32}$/);
    expect(chaveDaChamada(1)).not.toBe(chaveDaChamada(0));
  });

  it('falha não reenvia sozinha; "Tentar novamente" usa a mesma chave e não duplica a pergunta', () => {
    ask.and.returnValue(falha());
    enviar('Qual o prazo do recurso?');
    expect(ask).toHaveBeenCalledTimes(1);

    const aviso = chat.mensagens().at(-1)!;
    expect(aviso.failure?.state).toBe('verificar');
    expect(aviso.pendingSend).toEqual(jasmine.objectContaining<PendingSend>({ question: 'Qual o prazo do recurso?', idempotencyKey: chaveDaChamada(0) }));
    expect(chat.mensagens().filter((m) => m.role === 'user').length).toBe(1);

    ask.and.returnValue(of(resposta('Prazo de 15 dias.')));
    chat.reenviar(aviso);

    expect(ask).toHaveBeenCalledTimes(2);
    expect(chaveDaChamada(1)).toBe(chaveDaChamada(0));
    expect(ask.calls.argsFor(1)[0]).toEqual(ask.calls.argsFor(0)[0]);
    const lista = chat.mensagens();
    expect(lista.filter((m) => m.role === 'user').length).toBe(1);
    expect(lista.some((m) => m.pendingSend)).toBeFalse();
    expect(lista.at(-1)!.content).toBe('Prazo de 15 dias.');
  });

  it('não aceita outro envio enquanto um está em andamento', () => {
    const pendente = new Subject<ChatResponse>();
    ask.and.returnValue(pendente);
    enviar('Primeira pergunta');
    enviar('Segunda pergunta');
    expect(ask).toHaveBeenCalledTimes(1);
    pendente.next(resposta('ok'));
    pendente.complete();
  });

  it('falha definitiva (422) mostra a recusa sem botão de reenvio', () => {
    ask.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { error: { code: 'RAG_REQUEST_REJECTED', message: 'Peças ainda não são suportadas.' } } })),
    );
    enviar('Elabore uma contestação');
    const aviso = chat.mensagens().at(-1)!;
    expect(aviso.content).toBe('Peças ainda não são suportadas.');
    expect(aviso.failure?.state).toBe('falhou');
    expect(aviso.pendingSend).toBeUndefined();
  });

  it('falha numa conversa nova adota a conversa criada no servidor; o reenvio mantém o pedido original', () => {
    ask.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 504, error: { error: { code: 'OPERATION_UNCERTAIN', details: { operation: { id: 'op', status: 'uncertain', conversation_id: 'conv-nova' } } } } })),
    );
    enviar('Primeira pergunta');
    expect(chat.currentConversationId()).toBe('conv-nova');
    ask.and.returnValue(of(resposta('ok')));
    chat.reenviar(chat.mensagens().at(-1)!);
    expect((ask.calls.argsFor(1)[0] as { conversationId?: string }).conversationId).toBeUndefined();
  });

  describe('anexos (US4)', () => {
    const arquivo = (size = 10, type = 'application/pdf', name = 'peca.pdf') => {
      const f = new File(['%PDF-1.7'], name, { type });
      Object.defineProperty(f, 'size', { value: size });
      return f;
    };

    it('acima de 15.000.000 bytes ou tipo não suportado: não envia', () => {
      chat.processarArquivo(arquivo(15_000_001));
      chat.processarArquivo(arquivo(10, 'application/zip', 'a.zip'));
      expect(upload).not.toHaveBeenCalled();
      expect(chat.documentosAnexados().length).toBe(0);
    });

    it('falha temporária: "tentar de novo" reenvia o MESMO arquivo com a MESMA chave', () => {
      upload.and.returnValue(throwError(() => new HttpErrorResponse({ status: 503, error: { error: { code: 'RAG_UNAVAILABLE', message: 'Indisponível.' } } })));
      chat.processarArquivo(arquivo());
      const anexo = chat.documentosAnexados()[0]!;
      expect(anexo.status).toBe('erro');
      expect(anexo.podeTentarDeNovo).toBeTrue();

      upload.and.returnValue(of({ document_id: 'd1', filename: 'peca.pdf', conversation_id: 'conv-doc', status: 'completo', chunks_created: 1, operation: { id: 'op', status: 'completed', replayed: false }, usage: null, cost: null }));
      chat.enviarAnexo(anexo);
      expect(upload.calls.argsFor(1)[0]).toBe(upload.calls.argsFor(0)[0]);
      expect(upload.calls.argsFor(1)[1]).toBe(upload.calls.argsFor(0)[1]);
      expect(chat.documentosAnexados()[0]!.status).toBe('completo');
      expect(chat.currentConversationId()).toBe('conv-doc');
    });

    it('recusa definitiva (415) não oferece reenvio', () => {
      upload.and.returnValue(throwError(() => new HttpErrorResponse({ status: 415, error: { error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Tipo diferente do conteúdo.' } } })));
      chat.processarArquivo(arquivo());
      expect(chat.documentosAnexados()[0]).toEqual(jasmine.objectContaining({ status: 'erro', erro: 'Tipo diferente do conteúdo.', podeTentarDeNovo: false }));
    });
  });
});
