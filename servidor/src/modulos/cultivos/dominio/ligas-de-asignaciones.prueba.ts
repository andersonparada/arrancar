import { describe, expect, it } from 'vitest';
import { movimientosLigadosACostos } from './ligas-de-asignaciones.js';

describe('lo que los costos asignados impiden en Bancos', () => {
  it('con una asignación vigente, todo salvo desmarcar', () => {
    const [ligado] = movimientosLigadosACostos([{ movimientoId: 'm-1', vigentes: true }]);

    expect(ligado).toMatchObject({
      movimientoId: 'm-1',
      impide: ['anular', 'blanquear', 'corregir', 'eliminar', 'reclasificar'],
      liga: { modulo: 'cultivos', clase: 'costos', situacion: 'vigente', documentos: [] },
    });
  });

  it('con todas anuladas, solo lo que borraría el movimiento', () => {
    const [ligado] = movimientosLigadosACostos([{ movimientoId: 'm-1', vigentes: false }]);

    expect(ligado).toMatchObject({ impide: ['blanquear', 'eliminar'], liga: { situacion: 'anulada' } });
  });
});
