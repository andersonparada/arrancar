import { describe, expect, it } from 'vitest';
import type { Recibo } from '../../servicios/planillas.api';
import { buscarRecibos } from './recibos-de-la-planilla';

const recibos = ['Zoila Pérez', 'José Díaz', 'Ana López'].map(
  (nombre, i) => ({ id: String(i), nombreDelTrabajador: nombre }) as Recibo,
);

describe('buscarRecibos', () => {
  it('sin texto devuelve todos por nombre', () => {
    expect(buscarRecibos(recibos, '').map((r) => r.nombreDelTrabajador)).toEqual([
      'Ana López',
      'José Díaz',
      'Zoila Pérez',
    ]);
  });

  it('encuentra sin importar tildes ni mayúsculas', () => {
    expect(buscarRecibos(recibos, 'JOSE').map((r) => r.id)).toEqual(['1']);
    expect(buscarRecibos(recibos, ' perez ').map((r) => r.id)).toEqual(['0']);
  });

  it('no cambia el orden de la lista original', () => {
    buscarRecibos(recibos, '');
    expect(recibos[0]?.nombreDelTrabajador).toBe('Zoila Pérez');
  });
});
