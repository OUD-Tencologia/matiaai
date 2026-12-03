import { TestBed } from '@angular/core/testing';
import { BuilderData, emptyBuilderData } from '../../data/document-template.models';
import { LetterheadPreview, textOnColor } from './letterhead-preview';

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

  const page = (el: HTMLElement) => el.querySelector('.page') as HTMLElement;

  it('centered: logo e nome no cabeçalho centralizado, contatos no rodapé', () => {
    const el = render({ layout: 'centered', office_name: 'Silva Adv', address: 'Rua A', phone: '123' }, 'blob:logo');
    expect(el.querySelector('.head-centered .head-centered__logo')).toBeTruthy();
    expect(el.querySelector('.head-centered .office')?.textContent).toContain('Silva Adv');
    expect(el.querySelector('.foot-classic')?.textContent).toContain('Rua A  ·  123');
    expect(page(el).classList).toContain('page--centered');
  });

  it('top_band: nome sobre a faixa com texto em contraste (escuro em cor clara)', () => {
    const el = render({ layout: 'top_band', office_name: 'Silva Adv', primary_color: '#F2C14E' }, 'blob:logo');
    expect(el.querySelector('.top-band .office')?.textContent).toContain('Silva Adv');
    expect(el.querySelector('.top-band__logo')).toBeTruthy();
    expect(page(el).style.getPropertyValue('--lh-on-color')).toBe('#1A1A1A');
  });

  it('footer_band: contatos e numeração na faixa do rodapé', () => {
    const el = render({ layout: 'footer_band', email: 'a@b.com', website: 'x.adv.br', primary_color: '#7A1F2B' });
    expect(el.querySelector('.bottom-band')?.textContent).toContain('x.adv.br  ·  a@b.com');
    expect(el.querySelector('.bottom-band')?.textContent).toContain('Página 1 de 1');
    expect(page(el).style.getPropertyValue('--lh-on-color')).toBe('#FFFFFF');
  });

  it('fontes do timbre e do texto viram variáveis CSS (padrão Georgia/Arial)', () => {
    let el = render({ heading_font: 'Garamond', body_font: 'Calibri' });
    expect(page(el).style.getPropertyValue('--lh-heading-font')).toContain('Garamond');
    expect(page(el).style.getPropertyValue('--lh-body-font')).toContain('Calibri');
    el = render({ heading_font: undefined, body_font: undefined });
    expect(page(el).style.getPropertyValue('--lh-heading-font')).toContain('Georgia');
    expect(page(el).style.getPropertyValue('--lh-body-font')).toContain('Arial');
  });

  it('textOnColor segue a regra do backend', () => {
    expect(textOnColor('#1E3A5F')).toBe('#FFFFFF');
    expect(textOnColor('#FFFFFF')).toBe('#1A1A1A');
  });
});
