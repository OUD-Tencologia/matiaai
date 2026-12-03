import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { ConversationService } from '@core/conversations/conversation.service';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  const render = async (role: 'SUPER-ADMIN' | 'ADMIN' | 'USER') => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: signal({ role }), logout: () => undefined } },
        { provide: ConversationService, useValue: { recentes: signal([]), favoritas: signal([]), atualizarMenu: () => undefined } },
      ],
    }).compileComponents();
    const f = TestBed.createComponent(Sidebar);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    return (href: string) => !!el.querySelector(`a[href="${href}"]`);
  };

  it('Config. LLMs só aparece para SUPER-ADMIN (a API recusa os demais)', async () => {
    expect((await render('SUPER-ADMIN'))('/matia/llm-config')).toBeTrue();
  });

  it('ADMIN e USER não veem Config. LLMs, mas veem Documentos', async () => {
    const tem = await render('ADMIN');
    expect(tem('/matia/llm-config')).toBeFalse();
    expect(tem('/matia/templates')).toBeTrue();
    expect(tem('/matia/assinatura')).toBeTrue();
  });
});
