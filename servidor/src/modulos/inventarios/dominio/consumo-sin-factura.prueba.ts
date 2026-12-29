import { describe, expect, it } from 'vitest';
import { cantidadesPorGrupo, dondeEsta } from './consumo-sin-factura.js';
import type { MovimientoDelKardex } from './costeo/movimientos-del-kardex.js';

const DIEZ_MIL = 10_000n;

type Dicho = Pick<MovimientoDelKardex, 'tipo' | 'costoTotal' | 'fecha'> & { unidades: bigint };

function movimiento(id: string, { tipo, unidades, costoTotal, fecha }: Dicho): MovimientoDelKardex {
  const cantidad = (tipo === 'entrada' ? unidades : -unidades) * DIEZ_MIL;
  return {
    ...{ id, documentoId: `doc-${id}`, articuloId: 'a', bodegaId: 'b', loteId: null, secuencia: Number(unidades) },
    ...{ tipo, fecha, cantidad, costoTotal, costoUnitario: 0n, costoDelMetodo: tipo === 'salida' },
    ...{ saldoCantidad: 0n, saldoValor: 0n, montoAResultados: 0n },
  };
}

const TRAMOS = [{ desde: '0000-01-01', metodo: 'promedio_ponderado' as const }];

describe('dónde está al corte lo que sigue sin factura', () => {
  const movimientos = [
    movimiento('llego', { tipo: 'entrada', unidades: 40n, costoTotal: 1_000_000n, fecha: '2026-12-10' }),
    movimiento('vendidos', { tipo: 'salida', unidades: 12n, costoTotal: 300_000n, fecha: '2026-12-12' }),
    movimiento('siembra', { tipo: 'salida', unidades: 18n, costoTotal: 450_000n, fecha: '2026-12-31' }),
  ];
  const pendiente = { movimientoId: 'llego', articuloId: 'a', cantidad: 40n * DIEZ_MIL, monto: 1_000_000n };

  it('parte lo de la entrada entre lo que queda y cada salida, también las del día del corte (caso 22)', () => {
    const donde = dondeEsta({ movimientos, tramos: TRAMOS, corte: '2026-12-31' }, [pendiente]).get('llego')!;

    expect(donde).toEqual({
      enBodega: 250_000n,
      porSalida: [
        { salidaId: 'vendidos', monto: 300_000n },
        { salidaId: 'siembra', monto: 450_000n },
      ],
      sinSalida: 0n,
    });
  });

  it('un cambio de método que empieza después del corte no cuenta', () => {
    const tramos = [...TRAMOS, { desde: '2027-01-01', metodo: 'peps' as const }];
    const donde = dondeEsta({ movimientos, tramos, corte: '2026-12-31' }, [pendiente]).get('llego')!;

    expect(donde.enBodega).toBe(250_000n);
  });

  it('las cantidades de los tres grupos suman siempre lo pendiente', () => {
    const grupos = cantidadesPorGrupo(10_000n, { enBodega: 1n, enProceso: 1n, consumido: 1n });

    expect(grupos.enBodega + grupos.enProceso + grupos.consumido).toBe(10_000n);
  });
});
