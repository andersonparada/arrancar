/** PL-EMB-2: la partida de pasar lo retenido de una orden a otra y la de quitar ese traslado. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { BANDEJA } from './planilla-embargos-liberacion.soporte.js';
import { aprobarSemana } from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import {
  auxiliar,
  lineaDe,
  porEntregar,
  prepararRetencionContable,
  type RetencionContable,
} from './contabilidad-planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
let base: RetencionContable;
let trasladoId: string;
let antes: number;

beforeAll(async () => {
  base = await prepararRetencionContable(entorno, 'Partida de reasignacion', { cuota: '100000.00' });
  const otra = await crearDescuento(
    base.cuenta.propietario,
    embargoDe(base.escenario, {
      expediente: '01234-2026-00088',
      fechaDeNotificacion: '2026-02-25',
      cuota: '100.00',
    }),
  );
  const lineaDeReciboId = await lineaDe(base.embargoId, await aprobarSemana(base, 1));
  const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
    tipo: 'sobre_lo_retenido',
    destinoDeLoRetenido: 'entregar_al_acreedor',
    firmeza: null,
    favoreceAEsta: false,
    otrasOrdenes: [{ descuentoId: otra.id, favorecida: true }],
  });
  antes = await porEntregar(base);
  const pedido = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/reasignaciones`, {
    resolucionId,
    lineaDeReciboId,
    ordenDestinoId: otra.id,
    monto: '100.00',
    motivo: 'El juzgado manda pasarlo a la otra orden',
  });
  expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
  trasladoId = pedido.cuerpo.id;
  const autorizado = await base.autorizador.post(`${BANDEJA}/${trasladoId}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
  });
  expect(autorizado.estado, JSON.stringify(autorizado.cuerpo)).toBe(200);
});

const delTraslado = async () => (await auxiliar(base)).filter(({ glosa }) => glosa.includes('easignaci'));

describe('pasar lo retenido a otra orden, en Contabilidad', () => {
  it('mueve el auxiliar entre las dos órdenes sin cambiar lo que se debe', async () => {
    const lineas = await delTraslado();

    expect(lineas).toMatchObject([
      { debe: '0.00', haber: '100.00', permiso_de_lectura: 'planilla.embargos.ver' },
      { debe: '100.00', haber: '0.00', permiso_de_lectura: 'planilla.embargos.ver' },
    ]);
    expect(lineas[0]!.referencia_reservada).not.toBe(lineas[1]!.referencia_reservada);
    expect(await porEntregar(base)).toBe(antes);
  });

  it('quitado, la partida contraria deja cada auxiliar como estaba', async () => {
    const quitar = await base.cuenta.propietario.post(`${BANDEJA}/${trasladoId}/quitar`, {
      motivo: 'El juzgado aclaró su resolución',
    });
    expect((await resolverSolicitud(base.autorizador, quitar.cuerpo.id)).estado).toBe(200);

    const neto = new Map<string | null, number>();
    for (const { referencia_reservada, debe, haber } of await delTraslado()) {
      neto.set(referencia_reservada, (neto.get(referencia_reservada) ?? 0) + Number(haber) - Number(debe));
    }
    expect([...neto.values()]).toEqual([0, 0]);
  });
});
