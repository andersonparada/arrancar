/**
 * PL-EMB-1, paso 6b: una orden que la resolución no nombra frena una parte de lo autorizado. No se paga en parte: se
 * quita la liberación y con otra resolución se entrega todo, sin anular ningún pago.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  autorizarLiberacion,
  BANDEJA,
  lineaEnLaLista,
  pedirLiberacion,
  resolucionSobreLoRetenido,
} from './planilla-embargos-liberacion.soporte.js';
import { pagarLoLiberado, prepararLiberada } from './planilla-retenciones-liberado.soporte.js';

const entorno = usarEntornoApi();
let base: Awaited<ReturnType<typeof prepararLiberada>>;
let alimentosId: string;

beforeAll(async () => {
  base = await prepararLiberada(entorno, 'Liberado en parte');
  const alimentos = await crearDescuento(
    base.x,
    embargoDe(base.escenario, {
      clase: 'embargo_alimentos',
      cuota: '1500.00',
      expediente: '01234-2026-00050',
      fechaDeNotificacion: '2026-04-20',
      fechaDeInicio: '2026-04-20',
      alimentosAtrasadosDesde: '2026-01-01',
      montoDeAtrasos: '30',
    }),
  );
  alimentosId = alimentos.id;
});

/** La resolución que nombra a las dos órdenes, pedida por X y autorizada por Y. */
async function liberarNombrandoALasDos(): Promise<void> {
  const resolucion = resolucionSobreLoRetenido(base);
  const resolucionId = await registrarLevantamiento(base.x, base.embargoId, {
    ...resolucion,
    otrasOrdenes: [...resolucion.otrasOrdenes, { descuentoId: alimentosId, favorecida: false }],
  });
  const pedida = await pedirLiberacion(base.x, base, { resolucionId });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  expect((await autorizarLiberacion(base.y, pedida.cuerpo.id)).estado).toBe(200);
}

describe('una orden sin nombrar frena una parte de lo autorizado', () => {
  it('no paga en parte: la lista y el pago lo dicen con el mismo código', async () => {
    const linea = await lineaEnLaLista(base.x, base.linea.id);
    const pedido = await pagarLoLiberado(base, base.x);

    expect(linea).toMatchObject({
      liberada: { monto: '0.00', puedePagar: false },
      liberacionFrenada: { codigo: 'liberacion_frenada_en_parte', seLiberaHoy: '70.00' },
    });
    expect(codigoDe(pedido)).toBe('liberacion_frenada_en_parte');
    expect((pedido.cuerpo as { error: { mensaje: string } }).error.mensaje).toContain('Q70.00');
  });

  it('quitada y pedida otra que nombra a las dos, se entrega todo', async () => {
    const quitar = await base.x.post(`${BANDEJA}/${base.autorizacionId}/quitar`, { motivo: 'Llegó otra orden' });
    expect(quitar.estado, JSON.stringify(quitar.cuerpo)).toBe(201);
    expect((await resolverSolicitud(base.y, quitar.cuerpo.id)).estado).toBe(200);
    await liberarNombrandoALasDos();

    const pago = await pagarLoLiberado(base, base.x);

    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);
    expect(pago.cuerpo.monto).toBe(base.linea.monto);
    expect(await lineaEnLaLista(base.x, base.linea.id)).toBeUndefined();
  });
});
