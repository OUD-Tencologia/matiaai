import { TestBed } from '@angular/core/testing';
import { Confirmation, ConfirmationService } from 'primeng/api';
import { ConfirmService } from './confirm.service';

describe('ConfirmService', () => {
  let service: ConfirmService;
  let primeng: jasmine.SpyObj<ConfirmationService>;
  let last: () => Confirmation;

  beforeEach(() => {
    primeng = jasmine.createSpyObj<ConfirmationService>('ConfirmationService', ['confirm']);
    TestBed.configureTestingModule({ providers: [{ provide: ConfirmationService, useValue: primeng }] });
    service = TestBed.inject(ConfirmService);
    last = () => primeng.confirm.calls.mostRecent().args[0];
  });

  it('resolves true when accepted', async () => {
    const result = service.confirm({ title: 'T', message: 'M' });
    last().accept?.();
    expect(await result).toBeTrue();
  });

  it('resolves false when rejected', async () => {
    const result = service.confirm({ title: 'T', message: 'M' });
    last().reject?.();
    expect(await result).toBeFalse();
  });

  it('uses default labels (data-model ConfirmOptions.acceptLabel / rejectLabel)', () => {
    service.confirm({ title: 'T', message: 'M' });
    expect(last().acceptLabel).toBe('Confirmar');
    expect(last().rejectLabel).toBe('Cancelar');
    expect(last().header).toBe('T');
    expect(last().message).toBe('M');
  });

  it('marks destructive confirmations (ConfirmOptions.danger) and focuses "Cancelar"', () => {
    service.confirm({ title: 'T', message: 'M', danger: true });
    expect(last().icon).toBe('pi pi-exclamation-triangle');
    expect(last().defaultFocus).toBe('reject');
    expect(service.isDanger(last())).toBeTrue();
  });

  it('confirmDelete builds a destructive confirmation for the entity', async () => {
    const result = service.confirmDelete('o usuário Ana');
    const c = last();
    expect(c.header).toBe('Confirmar exclusão');
    expect(c.message).toBe('Excluir o usuário Ana? Esta ação não pode ser desfeita.');
    expect(c.acceptLabel).toBe('Excluir');
    expect(service.isDanger(c)).toBeTrue();
    c.accept?.();
    expect(await result).toBeTrue();
  });
});
