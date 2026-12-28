import { describe, expect, it } from 'vitest';
import { hayQueDevolver, textoDeDevolver } from './hay-que-devolver';

const lineas = (...tipos: string[]) => tipos.map((tipo) => ({ tipo }));

describe('cuándo se ofrece devolver y con qué nombre', () => {
  it('se ofrece mientras quede algo de la venta', () => {
    expect(hayQueDevolver({ total: '100.00' })).toBe(true);
    expect(hayQueDevolver({ total: '100.00', neto: '0.00' })).toBe(false);
  });

  it('una venta solo de servicios se rebaja: no habla de mercadería', () => {
    expect(textoDeDevolver(lineas('servicio', 'servicio'))).toBe('Rebajar servicios');
  });

  it('con algún bien, aunque no lleve existencia, se devuelve mercadería', () => {
    expect(textoDeDevolver(lineas('servicio', 'bien_sin_existencia'))).toBe('Devolver mercadería');
    expect(textoDeDevolver(lineas('articulo'))).toBe('Devolver mercadería');
  });
});
