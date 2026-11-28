import { TestBed } from '@angular/core/testing';
import { MessageService, ToastMessageOptions } from 'primeng/api';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let messages: jasmine.SpyObj<MessageService>;

  beforeEach(() => {
    messages = jasmine.createSpyObj<MessageService>('MessageService', ['add', 'clear']);
    TestBed.configureTestingModule({
      providers: [{ provide: MessageService, useValue: messages }],
    });
    service = TestBed.inject(NotificationService);
  });

  const lastAdded = (): ToastMessageOptions =>
    messages.add.calls.mostRecent().args[0] as ToastMessageOptions;

  it('uses default durations per type (data-model Notification.life)', () => {
    service.success('ok');
    expect(lastAdded().life).toBe(3000);
    service.info('info');
    expect(lastAdded().life).toBe(3000);
    service.warn('atenção');
    expect(lastAdded().life).toBe(5000);
    service.error('falhou');
    expect(lastAdded().life).toBe(7000);
  });

  it('uses default summaries per type (Notification.summary)', () => {
    service.success('a');
    expect(lastAdded().summary).toBe('Sucesso');
    service.info('b');
    expect(lastAdded().summary).toBe('Informação');
    service.warn('c');
    expect(lastAdded().summary).toBe('Atenção');
    service.error('d');
    expect(lastAdded().summary).toBe('Erro');
  });

  it('maps types to PrimeNG severities and makes errors closable', () => {
    service.error('falhou');
    expect(lastAdded().severity).toBe('error');
    expect(lastAdded().closable).toBeTrue();
    service.warn('x');
    expect(lastAdded().severity).toBe('warn');
  });

  it('ignores an identical notification already visible (Notification.key)', () => {
    service.success('Salvo', 'Sucesso');
    service.success('Salvo', 'Sucesso');
    expect(messages.add).toHaveBeenCalledTimes(1);
  });

  it('shows the same text again after the previous one expired', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 10, 27, 10, 0, 0));
    service.success('Salvo');
    jasmine.clock().tick(3100);
    service.success('Salvo');
    expect(messages.add).toHaveBeenCalledTimes(2);
    jasmine.clock().uninstall();
  });

  it('keeps at most 4 visible notifications, evicting the oldest', () => {
    ['1', '2', '3', '4'].forEach((t) => service.info(t));
    expect(service.visibleCount()).toBe(4);
    service.info('5');
    expect(service.visibleCount()).toBe(4);
    expect(messages.clear).toHaveBeenCalled();
    const details = messages.add.calls.allArgs().slice(-4).map((a) => (a[0] as ToastMessageOptions).detail);
    expect(details).toEqual(['2', '3', '4', '5']);
  });

  it('emits "Sessão expirada" only once until the session is reset', () => {
    service.sessionExpired();
    service.sessionExpired();
    expect(messages.add).toHaveBeenCalledTimes(1);
    service.resetSession();
    service.clear();
    service.sessionExpired();
    expect(messages.add).toHaveBeenCalledTimes(2);
  });
});
