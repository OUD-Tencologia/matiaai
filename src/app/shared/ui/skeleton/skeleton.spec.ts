import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Skeleton } from './skeleton';

@Component({ imports: [Skeleton], template: `<app-skeleton [lines]="3" /><app-skeleton id="c" shape="circle" width="40px" />` })
class Host {}

describe('Skeleton (app-skeleton)', () => {
  it('renders the requested number of lines, hidden from assistive tech', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const first: HTMLElement = f.nativeElement.querySelector('app-skeleton');
    expect(first.querySelectorAll('.app-skeleton').length).toBe(3);
    expect(first.getAttribute('aria-hidden')).toBe('true');
    expect(f.nativeElement.querySelector('#c .app-skeleton--circle')).toBeTruthy();
  });
});
