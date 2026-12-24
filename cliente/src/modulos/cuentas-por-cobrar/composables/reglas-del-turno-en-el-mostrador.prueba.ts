import { describe, expect, it } from 'vitest';
import { comoAbrirElTurno } from './reglas-del-mostrador';

describe('mostrador sin turno abierto', () => {
  it('manda a «Turnos de caja», donde sí se abre', () => {
    expect(comoAbrirElTurno(true)).toContain('en «Turnos de caja»');
    expect(comoAbrirElTurno(false)).toContain('Pida a quien lleva las cajas');
  });
});
