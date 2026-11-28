import { TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';

describe('Avatar (app-avatar)', () => {
  function render(name: string, src: string | null = null) {
    const f = TestBed.createComponent(Avatar);
    f.componentRef.setInput('name', name);
    f.componentRef.setInput('src', src);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  }

  it('shows initials of first and last names', () => {
    expect(render('Ana Maria Souza').textContent).toContain('AS');
    expect(render('Carlos').textContent).toContain('C');
    expect(render('').textContent).toContain('?');
  });

  it('shows the image when src is provided', () => {
    const el = render('Ana Souza', 'data:image/gif;base64,R0lGODlhAQABAAAAACw=');
    expect(el.querySelector('img')?.getAttribute('alt')).toBe('Ana Souza');
  });
});
