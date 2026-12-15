import { describe, expect, it } from 'vitest';
import { opcionesDePersonas } from './opciones-de-personas';

const personas = [
  { id: 'b', nombre: 'Zoila Cruz', codigo: 'T-2' },
  { id: 'a', nombre: 'Ana López', codigo: 'T-1' },
  { id: 'c', nombre: 'Mario Gil', codigo: 'T-3' },
];

describe('opciones de personas para el saldo', () => {
  it('van por nombre y sin las que ya tienen saldo', () => {
    const opciones = opcionesDePersonas(personas, new Set(['c']), null);
    expect(opciones.map((o) => o.valor)).toEqual([null, 'a', 'b']);
    expect(opciones[1]?.texto).toBe('Ana López (T-1)');
  });

  it('conserva a la persona elegida aunque ya tenga saldo', () => {
    expect(opcionesDePersonas(personas, new Set(['c']), 'c').map((o) => o.valor)).toContain('c');
  });
});
