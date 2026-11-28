import { withAlpha } from './color';

describe('withAlpha', () => {
  it('converts 6-digit hex to rgba', () => {
    expect(withAlpha('#003f88', 0.5)).toBe('rgba(0, 63, 136, 0.5)');
  });

  it('expands 3-digit hex', () => {
    expect(withAlpha('#fff', 1)).toBe('rgba(255, 255, 255, 1)');
  });
});
