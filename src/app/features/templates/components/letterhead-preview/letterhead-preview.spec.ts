import { TestBed } from '@angular/core/testing';
import { BuilderData, emptyBuilderData } from '../../data/document-template.models';
import { LetterheadPreview } from './letterhead-preview';

describe('LetterheadPreview', () => {
  const render = (data: Partial<BuilderData>, logo: string | null = null) => {
    const f = TestBed.createComponent(LetterheadPreview);
    f.componentRef.setInput('data', { ...emptyBuilderData(), ...data });
    f.componentRef.setInput('logoUrl', logo);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };

  it('classic: nome, lema, contatos no rodapé e cor principal', () => {
    const el = render({ office_name: 'Silva Adv', tagline: 'Desde 1987', address: 'Rua A', phone: '123', email: 'a@b.com', primary_color: '#AA0000' });
    expect(el.querySelector('.office')?.textContent).toContain('Silva Adv');
    expect(el.querySelector('.foot-classic')?.textContent).toContain('Rua A  ·  123');
    expect(el.querySelector('.band')).toBeNull();
    expect((el.querySelector('.page') as HTMLElement).style.getPropertyValue('--lh-color')).toBe('#AA0000');
  });

  it('side_band: faixa com logo e contatos; nome padrão quando vazio; cor inválida cai no padrão', () => {
    const el = render({ layout: 'side_band', office_name: '', email: 'a@b.com', primary_color: 'azul' }, 'blob:logo');
    expect(el.querySelector('.band .band__logo')).toBeTruthy();
    expect(el.querySelector('.band__contacts')?.textContent).toContain('a@b.com');
    expect(el.querySelector('.office')?.textContent).toContain('Nome do escritório');
    expect((el.querySelector('.page') as HTMLElement).style.getPropertyValue('--lh-color')).toBe('#1E3A5F');
  });
});
