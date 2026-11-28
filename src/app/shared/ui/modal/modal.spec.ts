import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmService } from '@core/confirm/confirm.service';
import { Modal, ModalSize } from './modal';

@Component({
  imports: [Modal],
  template: `
    <button id="opener" (click)="outer.set(true)">abrir</button>
    <app-modal [(visible)]="outer" title="Formulário" [size]="size()" [dirty]="dirty()" [dismissable]="dismissable()" (closed)="closedCount = closedCount + 1">
      <input id="campo" />
      <button id="inner-opener" (click)="inner.set(true)">abrir interno</button>
      <div modal-footer><span id="footer-content">rodapé</span></div>
    </app-modal>
    <app-modal [(visible)]="inner" title="Interno" size="sm"><p>interno</p></app-modal>
  `,
})
class Host {
  outer = signal(false);
  inner = signal(false);
  size = signal<ModalSize>('md');
  dirty = signal(false);
  dismissable = signal(true);
  closedCount = 0;
}

describe('Modal (app-modal)', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let confirm: jasmine.SpyObj<ConfirmService>;

  beforeEach(async () => {
    confirm = jasmine.createSpyObj<ConfirmService>('ConfirmService', ['confirm']);
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideNoopAnimations(), { provide: ConfirmService, useValue: confirm }],
    }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    host.inner.set(false);
    host.outer.set(false);
    fixture.detectChanges();
  });

  const dialogs = (): HTMLElement[] => Array.from(document.querySelectorAll('.app-modal'));
  const pressEscape = (target: EventTarget = document) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  const closeButton = (el: HTMLElement): HTMLButtonElement => el.querySelector('.app-modal__header button')!;

  function open(): HTMLElement {
    host.outer.set(true);
    fixture.detectChanges();
    tick(50);
    fixture.detectChanges();
    return dialogs()[0];
  }

  it('renders title, body and footer slot with the size class', fakeAsync(() => {
    host.size.set('lg');
    const el = open();
    expect(el.querySelector('.app-modal__title')?.textContent).toContain('Formulário');
    expect(el.querySelector('#campo')).toBeTruthy();
    expect(el.querySelector('.app-modal__footer #footer-content')).toBeTruthy();
    expect(document.querySelector('.app-modal-dialog--lg')).toBeTruthy();
    flush();
  }));

  it('closes with the close button and emits closed', fakeAsync(() => {
    const el = open();
    closeButton(el).click();
    tick(450);
    fixture.detectChanges();
    expect(host.outer()).toBeFalse();
    expect(host.closedCount).toBe(1);
    flush();
  }));

  it('asks for confirmation before discarding when dirty', fakeAsync(() => {
    host.dirty.set(true);
    confirm.confirm.and.returnValue(Promise.resolve(false));
    const el = open();
    closeButton(el).click();
    tick(450);
    fixture.detectChanges();
    expect(confirm.confirm).toHaveBeenCalled();
    expect(host.outer()).toBeTrue();

    confirm.confirm.and.returnValue(Promise.resolve(true));
    tick(450);
    closeButton(el).click();
    tick(450);
    fixture.detectChanges();
    expect(host.outer()).toBeFalse();
    flush();
  }));

  it('closes on Escape when dismissable and not dirty', fakeAsync(() => {
    open();
    pressEscape();
    tick(450);
    fixture.detectChanges();
    expect(host.outer()).toBeFalse();
    flush();
  }));

  it('does not close on Escape when dismissable is false', fakeAsync(() => {
    host.dismissable.set(false);
    open();
    pressEscape();
    tick(450);
    fixture.detectChanges();
    expect(host.outer()).toBeTrue();
    flush();
  }));

  it('with two modals open, Escape closes only the top one and focus returns to the bottom one', fakeAsync(() => {
    const outerEl = open();
    const innerOpener = outerEl.querySelector<HTMLButtonElement>('#inner-opener')!;
    innerOpener.focus();
    host.inner.set(true);
    fixture.detectChanges();
    tick(50);
    fixture.detectChanges();
    expect(dialogs().length).toBe(2);

    pressEscape();
    tick(450);
    fixture.detectChanges();
    expect(host.inner()).toBeFalse();
    expect(host.outer()).toBeTrue();
    expect(document.activeElement).toBe(innerOpener);
    flush();
  }));

  it('returns focus to the element that opened it', fakeAsync(() => {
    const opener = fixture.nativeElement.querySelector('#opener') as HTMLButtonElement;
    opener.focus();
    const el = open();
    closeButton(el).click();
    tick(450);
    fixture.detectChanges();
    expect(document.activeElement).toBe(opener);
    flush();
  }));
});
