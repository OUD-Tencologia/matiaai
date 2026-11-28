import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import axe from 'axe-core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Catalog } from './catalog';

/**
 * SC-005: os componentes do catálogo não podem ter violações de acessibilidade.
 * Contraste de cor não é verificado aqui (as variáveis do tema não são injetadas no teste);
 * os pares de cor dos tokens foram validados para AA em core/theme/matia-tokens.ts.
 */
describe('Catalog accessibility (axe)', () => {
  it('has no axe violations', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideNoopAnimations(), MessageService, ConfirmationService],
    });
    const fixture = TestBed.createComponent(Catalog);
    fixture.detectChanges();
    await fixture.whenStable();
    const result = await axe.run(fixture.nativeElement, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    });
    const summary = result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
    expect(summary).toEqual([]);
  });
});
