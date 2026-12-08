import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { ChatMessage, PendingSend } from '../../data/chat.models';
import { MessageBubble } from './message-bubble';

const envio: PendingSend = { question: 'Prazo?', idempotencyKey: 'a'.repeat(32), documental: false };

describe('MessageBubble — aviso de falha (spec 003, US2)', () => {
  let fixture: ComponentFixture<MessageBubble>;
  const montar = (m: ChatMessage) => {
    fixture = TestBed.createComponent(MessageBubble);
    fixture.componentRef.setInput('message', m);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const botao = (el: HTMLElement) => el.querySelector('.msg-actions button') as HTMLButtonElement | null;

  it('incerta: "Precisa de verificação" e "Verificar novamente" emite a mesma mensagem (mesmo envio)', () => {
    const msg: ChatMessage = { role: 'assistant', content: 'Não foi possível confirmar.', failure: { state: 'verificar', message: '' }, pendingSend: envio };
    const el = montar(msg);
    expect(el.textContent).toContain('Precisa de verificação');
    expect(botao(el)!.textContent).toContain('Verificar novamente');
    let emitida: ChatMessage | undefined;
    fixture.componentInstance.retry.subscribe((m) => (emitida = m));
    botao(el)!.click();
    expect(emitida!.pendingSend!.idempotencyKey).toBe(envio.idempotencyKey);
    // nada de custo num estado incerto
    expect(el.textContent).not.toMatch(/R\$|custo/i);
  });

  it('falha definitiva: só a mensagem, sem botão de reenvio', () => {
    const el = montar({ role: 'assistant', content: 'Peças ainda não são suportadas.', failure: { state: 'falhou', message: '' } });
    expect(el.textContent).toContain('Não processada');
    expect(botao(el)).toBeNull();
  });

  it('aguardar: botão desabilitado durante o Retry-After e nunca reenvia sozinho', fakeAsync(() => {
    const msg: ChatMessage = { role: 'assistant', content: 'Muitas solicitações.', failure: { state: 'aguardar', message: '', retryAfterSeconds: 3 }, pendingSend: envio };
    const el = montar(msg);
    let emitidas = 0;
    fixture.componentInstance.retry.subscribe(() => emitidas++);
    expect(el.textContent).toContain('Aguarde 3 s');
    expect(botao(el)!.disabled).toBeTrue();

    tick(3000);
    fixture.detectChanges();
    expect(botao(el)!.disabled).toBeFalse();
    expect(botao(el)!.textContent).toContain('Tentar novamente');
    tick(10000);
    expect(emitidas).toBe(0);
    discardPeriodicTasks();
  }));
});

describe('MessageBubble — fontes, validação e risco (spec 003, US6)', () => {
  const montar = (m: ChatMessage) => {
    const fixture = TestBed.createComponent(MessageBubble);
    fixture.componentRef.setInput('message', m);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('mostra validação e risco quando existem', () => {
    const el = montar({ role: 'assistant', content: 'Resposta.', validation_status: 'validado', risk_level: 'alto' });
    expect(el.textContent).toContain('Validação: validado');
    expect(el.textContent).toContain('Risco: alto');
    expect(el.querySelector('.app-badge--danger')).not.toBeNull();
  });

  it('mensagem antiga sem esses campos: nada aparece', () => {
    const el = montar({ role: 'assistant', content: 'Antiga.' });
    expect(el.querySelector('.msg-quality')).toBeNull();
  });

  it('fonte documental mostra o arquivo e as páginas, sem link; fonte de lei continua com link', () => {
    const el = montar({
      role: 'assistant', content: 'R.',
      sources: [
        { document_id: 'd1', filename: 'contrato.pdf', page_start: 2, page_end: 3, trecho: 'cláusula de multa', score: 0.9 },
        { document_id: 'd1', filename: 'contrato.pdf', page_start: 5, page_end: 5, trecho: 'foro', score: 0.8 },
        { titulo: 'CPC', numero_norma: '13.105', url_oficial: 'https://planalto', trecho: 'art. 335', score: 0.7 },
      ],
    });
    const docs = el.querySelectorAll('.source-card--doc');
    expect(docs.length).toBe(2);
    expect(docs[0]!.textContent).toContain('contrato.pdf · p. 2–3');
    expect(docs[1]!.textContent).toContain('p. 5');
    expect(docs[1]!.textContent).not.toContain('5–5');
    expect(el.querySelectorAll('a.source-card').length).toBe(1);
  });
});
