import { describe, expect, it } from 'vitest';
import { repartoAutomatico } from './reparto-automatico';

describe('reparto automático', () => {
  it('reparte mientras no se haya tocado y respeta lo puesto a mano', () => {
    expect(repartoAutomatico({}, {}, { a: '5.00' })).toEqual({ a: '5.00' });
    expect(repartoAutomatico({ a: '5.00' }, { a: '5.00' }, { a: '8.00' })).toEqual({ a: '8.00' });
    expect(repartoAutomatico({ b: '5.00' }, { a: '5.00' }, { a: '8.00' })).toBeNull();
    expect(repartoAutomatico({ a: '' }, { a: '5.00' }, { a: '8.00' })).toBeNull();
  });
});
