import { describe, expect, it } from 'vitest';
import { movimientosLigadosAPagos } from './pagos-que-ligan.js';

const TODO = ['desmarcar', 'eliminar', 'reclasificar'];

describe('los movimientos que los pagos tienen ligados', () => {
  it('con una nota ligada vigente impide las tres, aunque haya además uno anulado', () => {
    const ligados = movimientosLigadosAPagos([
      { movimientoId: 'm-1', forma: 'nota_ligada', estado: 'anulado' },
      { movimientoId: 'm-1', forma: 'nota_ligada', estado: 'vigente' },
    ]);

    expect(ligados).toEqual([{ movimientoId: 'm-1', impide: TODO }]);
  });

  it('con solo pagos anulados impide eliminar, y lo que emitió el pago lo protege su origen', () => {
    const ligados = movimientosLigadosAPagos([
      { movimientoId: 'm-1', forma: 'nota_ligada', estado: 'anulado' },
      { movimientoId: 'm-2', forma: 'cheque', estado: 'vigente' },
    ]);

    expect(ligados).toEqual([{ movimientoId: 'm-1', impide: ['eliminar'] }]);
  });
});
