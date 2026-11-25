import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { aCentavos, estadoDelReparto, faltaPorRepartir } from './partes-a-mano';
import { alternarEntrada, desmarcarVisibles, marcarVisibles } from './seleccion-de-entradas';

beforeEach(() => setActivePinia(createPinia()));

describe('selección de entradas', () => {
  it('marca y desmarca una entrada conservando el orden', () => {
    expect(alternarEntrada(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarEntrada(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('marca las visibles sin repetir y desmarca solo las visibles', () => {
    expect(marcarVisibles(['a'], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(desmarcarVisibles(['a', 'b', 'x'], ['a', 'b'])).toEqual(['x']);
  });
});

describe('partes a mano', () => {
  it('convierte a centavos sin errores de coma flotante', () => {
    expect(aCentavos('10.10')).toBe(1010);
    expect(aCentavos('0.29')).toBe(29);
    expect(aCentavos('')).toBe(0);
    expect(aCentavos('abc')).toBe(0);
  });

  it('dice cuánto falta, cuánto sobra o que está completo', () => {
    const base = { elegidas: ['a', 'b'], monto: '30.00' };
    expect(estadoDelReparto({ ...base, partes: { a: '10', b: '15' } })).toMatch(/Falta repartir/);
    expect(estadoDelReparto({ ...base, partes: { a: '20', b: '15' } })).toMatch(/Sobran/);
    expect(estadoDelReparto({ ...base, partes: { a: '10', b: '20' } })).toBe('Repartido por completo.');
    expect(faltaPorRepartir({ ...base, partes: { a: '10', b: '15' } })).toBe(500);
  });
});
