/** PL-EMB-2: pedir, autorizar y quitar el traslado de lo retenido a la orden que la resolución favorece. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { BANDEJA } from './planilla-embargos-liberacion.soporte.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  pedirTraslado,
  prepararTraslado,
  reasignable,
  registrarTraslado,
  retenidoSinEntregar,
  type Traslado,
} from './planilla-embargos-reasignacion.soporte.js';

const entorno = usarEntornoApi();

describe('pasar lo retenido a otra orden', () => {
  let base: Traslado;
  let resolucionId: string;
  let trasladoId: string;
  let antes: string;

  const autorizar = (id: string, cliente = base.autorizador) =>
    cliente.post(`${BANDEJA}/${id}/resolver`, { decision: 'autorizar', revisoElDocumento: true });

  beforeAll(async () => {
    base = await prepararTraslado(entorno, 'Reasignar retenido');
    antes = await retenidoSinEntregar(base, base.embargoId);
    resolucionId = await registrarTraslado(base);
  });

  it('ofrece lo que la favorecida habría tomado sin la otra delante', async () => {
    expect(await reasignable(base)).toMatchObject([{ ordenDestinoId: base.destinoId, maximo: '100.00' }]);
  });

  it('no deja pedir más que eso', async () => {
    expect(codigoDe(await pedirTraslado(base, resolucionId, '100.01'))).toBe('reasignacion_excede_la_linea');
  });

  it('queda pedido y no mueve dinero todavía', async () => {
    const pedido = await pedirTraslado(base, resolucionId, '100.00');

    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    trasladoId = pedido.cuerpo.id;
    expect(await retenidoSinEntregar(base, base.destinoId)).toBe('0.00');
    expect(codigoDe(await pedirTraslado(base, resolucionId, '50.00'))).toBe('solicitud_ya_pendiente');
  });

  it('no lo autoriza quien lo pidió, que además fijó a quién se entrega', async () => {
    expect(codigoDe(await autorizar(trasladoId, base.cuenta.propietario))).toBe('fijo_el_receptor');
  });

  it('al autorizarlo pasa el dinero de una orden a la otra', async () => {
    const respuesta = await autorizar(trasladoId);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(await retenidoSinEntregar(base, base.destinoId)).toBe('100.00');
    expect(Number(await retenidoSinEntregar(base, base.embargoId))).toBe(Number(antes) - 100);
    expect(await reasignable(base)).toMatchObject([{ maximo: '0.00' }]);
  });

  it('quitado antes de pagarlo, vuelve a la primera', async () => {
    const quitar = await base.cuenta.propietario.post(`${BANDEJA}/${trasladoId}/quitar`, {
      motivo: 'El juzgado aclaró su resolución',
    });
    expect(quitar.estado, JSON.stringify(quitar.cuerpo)).toBe(201);
    expect((await resolverSolicitud(base.autorizador, quitar.cuerpo.id)).estado).toBe(200);

    expect(await retenidoSinEntregar(base, base.destinoId)).toBe('0.00');
    expect(await retenidoSinEntregar(base, base.embargoId)).toBe(antes);
  });
});
