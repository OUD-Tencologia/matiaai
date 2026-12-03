import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { MessageList } from './message-list';

describe('MessageList', () => {
  it('scrollToMessage rola até a mensagem e a destaca por alguns segundos', fakeAsync(() => {
    const f = TestBed.createComponent(MessageList);
    f.componentRef.setInput('messages', [
      { id: 'm1', role: 'user', content: 'Pergunta', createdAt: new Date() },
      { id: 'm2', role: 'assistant', content: 'Contestação...', createdAt: new Date() },
    ]);
    f.detectChanges();
    const alvo = (f.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-message-id="m2"]')!;
    expect(alvo).toBeTruthy();
    const rolar = spyOn(alvo, 'scrollIntoView');

    f.componentInstance.scrollToMessage('m2');
    f.detectChanges();
    expect(alvo.classList).toContain('is-highlighted');
    tick(50);
    expect(rolar).toHaveBeenCalledWith(jasmine.objectContaining({ block: 'start' }));
    tick(4000);
    f.detectChanges();
    expect(alvo.classList).not.toContain('is-highlighted');
  }));
});
