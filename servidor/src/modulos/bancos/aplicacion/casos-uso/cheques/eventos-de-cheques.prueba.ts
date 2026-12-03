import { beforeEach, describe, expect, it } from 'vitest';
import { CUENTA, armarEntorno, emisionDe, operador } from './soporte-de-pruebas-de-cheques.js';

let casos: Awaited<ReturnType<typeof armarEntorno>>;

beforeEach(async () => {
  casos = await armarEntorno();
});

const emision = (cambios: Record<string, unknown> = {}) => emisionDe(casos.chequeId, cambios);

/** Los datos del último evento publicado con ese nombre. */
function ultimo(nombre: string) {
  const publicados = casos.eventos.publicados.filter((evento) => evento.nombre === nombre);
  return publicados.at(-1)?.datos as Record<string, unknown>;
}

describe('eventos de los cheques sin origen', () => {
  it('emitir publica el cheque con su número, su concepto y su beneficiario', async () => {
    const movimiento = await casos.emitir.ejecutar(operador, emision());

    expect(casos.eventos.nombres()).toEqual(['bancos.movimiento_registrado']);
    expect(ultimo('bancos.movimiento_registrado')).toMatchObject({
      movimientoId: movimiento.id,
      cuentaBancariaId: CUENTA,
      tipo: 'cheque',
      montoCentavos: 10000,
      beneficiario: 'Proveedor S.A.',
      conceptos: [{ montoCentavos: 10000, actividadDeFlujo: 'operacion' }],
    });
  });

  it('anular con el mes abierto publica la anulación sin inverso, con la fecha de hoy', async () => {
    const movimiento = await casos.emitir.ejecutar(operador, emision());

    await casos.anular.ejecutar(operador, { chequeId: casos.chequeId, motivo: 'Error' });

    expect(ultimo('bancos.movimiento_anulado')).toMatchObject({
      movimientoId: movimiento.id,
      forma: 'sin_inverso',
      fecha: '2026-09-29',
      fechaOriginal: '2026-02-01',
      inversoId: null,
      motivo: 'Error',
    });
  });

  it('anular con el mes conciliado publica la anulación con el inverso y su fecha', async () => {
    const movimiento = await casos.emitir.ejecutar(operador, emision());
    casos.movimientos.fechaConciliadaHasta = '2026-02-28';

    await casos.anular.ejecutar(operador, { chequeId: casos.chequeId, motivo: 'Nunca se cobró', fecha: '2026-03-05' });

    const inverso = (await casos.movimientos.listar({ cuentaBancariaId: CUENTA })).find((m) => m.id !== movimiento.id)!;
    expect(ultimo('bancos.movimiento_anulado')).toMatchObject({
      movimientoId: movimiento.id,
      forma: 'con_inverso',
      fecha: '2026-03-05',
      fechaOriginal: '2026-02-01',
      inversoId: inverso.id,
    });
  });

  it('anular un cheque disponible no publica nada', async () => {
    await casos.anular.ejecutar(operador, { chequeId: casos.chequeId, motivo: 'Roto' });

    expect(casos.eventos.publicados).toEqual([]);
  });

  it('blanquear publica el movimiento eliminado por cheque blanqueado', async () => {
    const movimiento = await casos.emitir.ejecutar(operador, emision());

    await casos.blanquear.ejecutar(operador, { chequeId: casos.chequeId, motivo: 'Emitido por error' });

    expect(ultimo('bancos.movimiento_eliminado')).toMatchObject({
      movimientoId: movimiento.id,
      fechaOriginal: '2026-02-01',
      montoCentavos: 10000,
      causa: 'cheque_blanqueado',
      motivo: 'Emitido por error',
    });
  });
});
