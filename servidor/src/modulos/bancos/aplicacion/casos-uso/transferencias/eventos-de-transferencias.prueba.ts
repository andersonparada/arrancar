import { beforeEach, describe, expect, it } from 'vitest';
import { DESTINO, ORIGEN, armarEntorno, operador, solicitud } from './soporte-de-pruebas-de-transferencias.js';

let casos: Awaited<ReturnType<typeof armarEntorno>>;

beforeEach(async () => {
  casos = await armarEntorno();
});

describe('eventos de las transferencias', () => {
  it('registrar publica solo la transferencia, con su pata de origen y de destino', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud());

    expect(casos.publicador.nombres()).toEqual(['bancos.transferencia_registrada']);
    expect(casos.publicador.publicados[0]!.datos).toMatchObject({
      empresaId: operador.empresaId,
      transferenciaId: registrada.id,
      fecha: '2026-01-15',
      montoCentavos: 10000,
      origen: {
        cuentaBancariaId: ORIGEN,
        movimientoId: registrada.movimientoOrigenId,
        concepto: { claveDeSistema: 'transferencia', montoCentavos: 10000 },
      },
      destino: { cuentaBancariaId: DESTINO, movimientoId: registrada.movimientoDestinoId },
    });
  });

  it('anular publica la transferencia anulada con sus dos inversos', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud());

    await casos.anular.ejecutar(operador, { transferenciaId: registrada.id, motivo: 'Error', fecha: '2026-02-01' });

    const anulada = casos.publicador.publicados.at(-1)!;
    expect(anulada.nombre).toBe('bancos.transferencia_anulada');
    expect(anulada.datos).toMatchObject({
      transferenciaId: registrada.id,
      forma: 'con_inverso',
      fecha: '2026-02-01',
      fechaOriginal: '2026-01-15',
      montoCentavos: 10000,
      cuentaOrigenId: ORIGEN,
      cuentaDestinoId: DESTINO,
      motivo: 'Error',
    });
    const datos = anulada.datos as { inversoOrigenId: string; inversoDestinoId: string };
    expect(datos.inversoOrigenId).toBeTruthy();
    expect(datos.inversoDestinoId).not.toBe(datos.inversoOrigenId);
  });

  it('eliminar avisa de cada nota con la transferencia que las unía', async () => {
    const registrada = await casos.registrar.ejecutar(operador, solicitud());
    casos.publicador.publicados.length = 0;

    await casos.eliminar.ejecutar(operador, { transferenciaId: registrada.id, motivo: 'Duplicada' });

    expect(casos.publicador.nombres()).toEqual(['bancos.movimiento_eliminado', 'bancos.movimiento_eliminado']);
    expect(casos.publicador.publicados.map((evento) => evento.datos)).toEqual([
      expect.objectContaining({
        movimientoId: registrada.movimientoOrigenId,
        causa: 'transferencia_eliminada',
        transferenciaId: registrada.id,
      }),
      expect.objectContaining({ movimientoId: registrada.movimientoDestinoId, causa: 'transferencia_eliminada' }),
    ]);
  });
});
