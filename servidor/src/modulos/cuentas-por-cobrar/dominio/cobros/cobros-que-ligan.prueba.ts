import { describe, expect, it } from 'vitest';
import { movimientosLigadosACobros } from './cobros-que-ligan.js';

describe('las notas que los cobros tienen ligadas', () => {
  it('con un cobro vigente o rechazado impide las tres; con solo anulados, eliminar', () => {
    const ligados = movimientosLigadosACobros([
      { movimientoId: 'm-1', estado: 'anulado' },
      { movimientoId: 'm-1', estado: 'rechazado' },
      { movimientoId: 'm-2', estado: 'anulado' },
    ]);

    expect(ligados).toEqual([
      { movimientoId: 'm-1', impide: ['desmarcar', 'eliminar', 'reclasificar'] },
      { movimientoId: 'm-2', impide: ['eliminar'] },
    ]);
  });
});
