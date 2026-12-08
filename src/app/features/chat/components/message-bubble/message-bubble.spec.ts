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
