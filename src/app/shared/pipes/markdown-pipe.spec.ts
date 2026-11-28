import { TestBed } from '@angular/core/testing';
import { MarkdownPipe } from './markdown-pipe';

describe('MarkdownPipe', () => {
  it('create an instance', () => {
    const pipe = TestBed.runInInjectionContext(() => new MarkdownPipe());
    expect(pipe).toBeTruthy();
  });

  it('renders markdown to html', () => {
    const pipe = TestBed.runInInjectionContext(() => new MarkdownPipe());
    const html = String(pipe.transform('**negrito**'));
    expect(html).toContain('negrito');
  });
});
