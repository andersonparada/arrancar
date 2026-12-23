import { describe, expect, it } from 'vitest';
import { movimientosLigadosACobros, type CobroDeUnaNota } from './cobros-que-ligan.js';

const TODO = ['anular', 'corregir', 'desmarcar', 'eliminar', 'reclasificar'];

const cobro = (movimientoId: string, estado: CobroDeUnaNota['estado'], numero = 'RC-000015'): CobroDeUnaNota => ({
  movimientoId,
  cobroId: `id-${numero}`,
  numero,
  estado,
});

const documento = (numero: string) => ({ id: `id-${numero}`, numero });

describe('las notas que los cobros tienen ligadas', () => {
  it('manda el vigente; sin él, el rechazado; con solo anulados impide eliminar', () => {
    const ligados = movimientosLigadosACobros([
      cobro('m-1', 'anulado', 'RC-000001'),
      cobro('m-1', 'rechazado', 'RC-000002'),
      cobro('m-2', 'anulado'),
      cobro('m-3', 'rechazado', 'RC-000003'),
      cobro('m-3', 'vigente', 'RC-000004'),
    ]);

    const liga = { modulo: 'cuentas-por-cobrar', clase: 'cobros' };
    expect(ligados).toEqual([
      {
        movimientoId: 'm-1',
        impide: TODO,
        liga: { ...liga, situacion: 'rechazada', documentos: [documento('RC-000002')] },
      },
      { movimientoId: 'm-2', impide: ['eliminar'], liga: { ...liga, situacion: 'anulada', documentos: [] } },
      {
        movimientoId: 'm-3',
        impide: TODO,
        liga: { ...liga, situacion: 'vigente', documentos: [documento('RC-000004')] },
      },
    ]);
  });

  it('con 30,000 cobros responde en un solo recorrido', () => {
    const cobros = Array.from({ length: 30_000 }, (_, i) => cobro(`m-${i}`, 'vigente', String(i)));
    const inicio = performance.now();

    expect(movimientosLigadosACobros(cobros)).toHaveLength(30_000);
    expect(performance.now() - inicio).toBeLessThan(2_000);
  });
});
