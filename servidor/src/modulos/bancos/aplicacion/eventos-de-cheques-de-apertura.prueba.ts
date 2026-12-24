import { describe, expect, it } from 'vitest';
import type { MovimientoDto } from './dto/movimiento.dto.js';
import { EventosDeMovimientos } from './eventos-de-movimientos.js';

/** Un posfechado de la carga sin dueño se avisa al anularlo (CT-ORI-h3); las demás partidas de la carga, no. */

const operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u' };
const detalle = { forma: 'sin_inverso' as const, fecha: '2026-03-05', inversoId: null, motivo: 'Extraviado' };

async function publicadosAlAnular(cambios: Partial<MovimientoDto>) {
  const publicados: { nombre: string; datos: object }[] = [];
  const publicador = {
    publicar: async (eventos: { nombre: string; datos: object }[]) => void publicados.push(...eventos),
  };
  const eventos = new EventosDeMovimientos(publicador as never, {} as never, {} as never);
  const cheque = {
    ...{ id: 'ch-1', cuentaBancariaId: 'banco-1', fecha: '2026-02-10', monto: '700.00', moneda: 'GTQ' },
    ...{ parteDeApertura: 'cheque_posfechado', moduloDeOrigen: null, saldoInicial: false },
    ...cambios,
  } as MovimientoDto;
  await eventos.anulado(operador as never, cheque, detalle);
  return publicados;
}

describe('anular un cheque de la carga inicial', () => {
  it('posfechado y sin módulo dueño: lo avisa a Contabilidad', async () => {
    const [evento] = await publicadosAlAnular({});

    expect(evento).toMatchObject({
      nombre: 'bancos.cheque_posfechado_anulado',
      datos: { movimientoId: 'ch-1', fechaOriginal: '2026-02-10', montoCentavos: 70_000, forma: 'sin_inverso' },
    });
  });

  it.each([
    ['ligado a un pago, lo contabiliza Cuentas por pagar', { moduloDeOrigen: 'cuentas-por-pagar' }],
    ['en circulación al corte, lo trae la carga', { parteDeApertura: 'cheque_en_circulacion' as const }],
    ['en otra moneda', { moneda: 'USD' }],
  ])('%s: no avisa', async (_caso, cambios) => {
    expect(await publicadosAlAnular(cambios)).toEqual([]);
  });
});
