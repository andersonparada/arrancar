/** PL-EMB-2: pedir, autorizar y quitar el traslado de lo retenido a la orden que la resolución favorece. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { PERMISOS_PARA_AUTORIZAR, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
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

describe('pagar lo que pasó a otra orden', () => {
  let base: Traslado;
  let trasladoId: string;
  let autorizaYPaga: Traslado['autorizador'];

  const pagar = (cliente: Traslado['autorizador']) =>
    cliente.post('/api/planilla/retenciones/pagos', {
      reasignaciones: [trasladoId],
      forma: 'transferencia',
      cuentaBancariaId: base.cuentaBancariaId,
    });
  const lista = async () => (await base.cuenta.propietario.get('/api/planilla/retenciones')).cuerpo;

  beforeAll(async () => {
    base = await prepararTraslado(entorno, 'Pagar reasignado');
    const pedido = await pedirTraslado(base, await registrarTraslado(base), '100.00');
    trasladoId = pedido.cuerpo.id;
    autorizaYPaga = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Autoriza',
      apellidos: 'Y paga',
      permisos: [...PERMISOS_PARA_AUTORIZAR, ...PERMISOS_DE_PAGOS, 'planilla.retenciones.pagar'],
    });
    const autorizado = await autorizaYPaga.post(`${BANDEJA}/${trasladoId}/resolver`, {
      decision: 'autorizar',
      revisoElDocumento: true,
    });
    expect(autorizado.estado, JSON.stringify(autorizado.cuerpo)).toBe(200);
  });

  it('se ve aparte de lo pagado y en la orden que lo recibe', async () => {
    const { reasignaciones, lineas } = await lista();

    expect(reasignaciones).toMatchObject([{ descuentoId: base.destinoId, porPagar: '100.00' }]);
    const deA = lineas.find((linea: { lineaId: string }) => linea.lineaId === base.linea.id);
    expect(deA).toMatchObject({ reasignado: '100.00', pagado: '0.00', puedePasarse: true });
  });

  it('no lo paga quien lo autorizó', async () => {
    expect(codigoDe(await pagar(autorizaYPaga))).toBe('paga_quien_libero');
  });

  it('la planilla de la línea no se anula con el dinero pasado a otra orden', async () => {
    const anulada = await base.cuenta.propietario.post(`/api/planilla/planillas/${base.planillaDeLaLineaId}/anular`, {
      motivo: 'Se calculó con un error',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(422);
  });

  it('lo paga otra persona, una sola vez aunque lleguen dos juntas, y ya no se puede quitar', async () => {
    const respuestas = await Promise.all([pagar(base.cuenta.propietario), pagar(base.cuenta.propietario)]);
    expect(respuestas.filter(({ estado }) => estado === 201)).toHaveLength(1);
    const pagado = respuestas.find(({ estado }) => estado === 201)!;

    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
    expect(pagado.cuerpo.monto).toBe('100.00');
    expect(await retenidoSinEntregar(base, base.destinoId)).toBe('0.00');
    expect((await lista()).reasignaciones).toEqual([]);
    expect((await pagar(base.cuenta.propietario)).estado).toBe(404);
    const quitar = await base.cuenta.propietario.post(`${BANDEJA}/${trasladoId}/quitar`, {
      motivo: 'El juzgado aclaró su resolución',
    });
    expect(codigoDe(quitar)).toBe('autorizacion_que_no_se_quita');
  });
});
