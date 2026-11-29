import { describe, expect, it } from 'vitest';
import { convencionDeLaFila } from './convencion-de-tipos';

describe('convencionDeLaFila', () => {
  it('dice la convención y el dólar usado en las monedas cruzadas', () => {
    expect(convencionDeLaFila({ convencion: 'unidades_por_usd', dolarUsado: '7.64489' })).toBe(
      'Unidades por dólar · dólar Q 7.64489',
    );
  });
  it('en el dólar no hay dólar usado', () => {
    expect(convencionDeLaFila({ convencion: 'quetzales_por_unidad', dolarUsado: null })).toBe('Quetzales por unidad');
  });
  it('sin convención queda vacío', () => {
    expect(convencionDeLaFila({ convencion: null, dolarUsado: null })).toBe('');
  });
});
