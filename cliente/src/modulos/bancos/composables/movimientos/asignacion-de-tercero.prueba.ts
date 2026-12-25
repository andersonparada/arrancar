import { describe, expect, it } from 'vitest';
import { asignacionesPorClase, sePuedeAsignar } from './asignacion-de-tercero';

const nota = { id: 'nota', tipo: 'credito' as const, puedeAsignarTercero: true };
const cheque = { id: 'cheque', tipo: 'cheque' as const, puedeAsignarTercero: true };

describe('indicar después de quién es el dinero', () => {
  it('cada clase con su permiso, y solo si el servidor deja', () => {
    const soloNotas = (permiso: string) => permiso === 'bancos.notas.editar';

    expect([nota, cheque].map((m) => sePuedeAsignar(m, soloNotas))).toEqual([true, false]);
    expect(sePuedeAsignar({ ...nota, puedeAsignarTercero: false }, soloNotas)).toBe(false);
  });

  it('reparte lo elegido entre notas y cheques, sin las clases vacías', () => {
    expect(asignacionesPorClase([nota, cheque], ['nota', 'cheque'], 'uno').map(([clase]) => clase)).toEqual([
      'notas',
      'cheques',
    ]);
    expect(asignacionesPorClase([nota, cheque], ['cheque'], null)).toEqual([
      ['cheques', [{ movimientoId: 'cheque', terceroId: null }]],
    ]);
  });
});
