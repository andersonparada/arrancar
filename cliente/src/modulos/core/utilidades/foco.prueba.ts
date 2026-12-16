import { describe, expect, it } from 'vitest';
import { destinoDeTab } from './foco';

describe('destinoDeTab', () => {
  it('no hace nada si no hay elementos enfocables', () => expect(destinoDeTab(0, -1, false)).toBeNull());
  it('desde el título va al primero con Tab y al último con Mayús+Tab', () => {
    expect(destinoDeTab(3, -1, false)).toBe(0);
    expect(destinoDeTab(3, -1, true)).toBe(2);
  });
  it('da la vuelta al llegar al final o al principio', () => {
    expect(destinoDeTab(3, 2, false)).toBe(0);
    expect(destinoDeTab(3, 0, true)).toBe(2);
  });
  it('en medio deja seguir al navegador', () => {
    expect(destinoDeTab(3, 1, false)).toBeNull();
    expect(destinoDeTab(3, 1, true)).toBeNull();
  });
});
