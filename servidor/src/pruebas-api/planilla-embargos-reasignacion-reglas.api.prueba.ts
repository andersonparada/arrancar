/** PL-EMB-2: qué detiene un traslado, qué ve quien lo autoriza y qué planillas obliga a calcular otra vez. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { planillaConDias, RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { autorizarLiberacion, BANDEJA, huellaDe } from './planilla-embargos-liberacion.soporte.js';
import { aprobar, calcular, codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  pedirTraslado,
  prepararTraslado,
  reasignable,
  registrarTraslado,
  type Traslado,
} from './planilla-embargos-reasignacion.soporte.js';

const entorno = usarEntornoApi();

const levantar = (base: Traslado, dia?: string) =>
  registrarLevantamiento(base.cuenta.propietario, base.embargoId, dia ? { fecha: dia, recibidaEl: dia } : {});

const favorecerALaOtra = (base: Traslado, cambios: Record<string, unknown>) =>
  registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
    tipo: 'sobre_lo_retenido',
    destinoDeLoRetenido: 'entregar_al_acreedor',
    firmeza: null,
    favoreceAEsta: false,
    otrasOrdenes: [{ descuentoId: base.destinoId, favorecida: true }],
    ...cambios,
  });

describe('las resoluciones que detienen el traslado', () => {
  let base: Traslado;
  let resolucionId: string;

  beforeAll(async () => {
    base = await prepararTraslado(entorno, 'Detener traslado');
    await levantar(base, '2026-03-20');
    resolucionId = await registrarTraslado(base);
  });

  it('la de devolver anterior a la que favorece a la otra no lo detiene', async () => {
    expect(await reasignable(base)).toContainEqual(expect.objectContaining({ resolucionId, maximo: '100.00' }));
    const pedido = await pedirTraslado(base, resolucionId, '1.00');
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const rechazo = { decision: 'rechazar', motivo: 'Solo se comprobaba que se podía pedir' };
    const rechazada = await base.autorizador.post(`${BANDEJA}/${pedido.cuerpo.id}/resolver`, rechazo);
    expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(200);
  });

  it('con «entregar al juzgado» no pasa a una orden que se entrega al beneficiario', async () => {
    const alJuzgado = await favorecerALaOtra(base, { destinoDeLoRetenido: 'entregar_al_juzgado' });

    expect(codigoDe(await pedirTraslado(base, alJuzgado, '50.00'))).toBe('destino_no_deja_pagar');
  });

  it('la de devolver que llega después lo detiene', async () => {
    await levantar(base);

    expect(codigoDe(await pedirTraslado(base, resolucionId, '50.00'))).toBe('resolucion_no_favorece');
  });
});

describe('autorizar el traslado', () => {
  let base: Traslado;
  let trasladoId: string;
  let planillaId: string;

  const autorizarCon = (huellaDeLoRevisado?: string) =>
    base.autorizador.post(`${BANDEJA}/${trasladoId}/resolver`, {
      decision: 'autorizar',
      revisoElDocumento: true,
      huellaDeLoRevisado,
    });

  beforeAll(async () => {
    base = await prepararTraslado(entorno, 'Ver a quien recibe');
    trasladoId = (await pedirTraslado(base, await registrarTraslado(base), '100.00')).cuerpo.id;
    planillaId = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 2 });
    await calcular(base, planillaId);
  });

  it('quien autoriza ve a quién se entregará lo de la orden que recibe', async () => {
    const { loRevisado } = (await base.autorizador.get(`${BANDEJA}/${trasladoId}`)).cuerpo;

    expect(loRevisado).toMatchObject({ entregaOrdenada: expect.any(String), periodoDesde: expect.any(String) });
    expect(loRevisado.beneficiarioNombre).toEqual(expect.any(String));
    expect(loRevisado.fijadoPorNombre).toEqual(expect.any(String));
  });

  it('no autoriza sin lo revisado ni si cambió la entrega desde que lo vio', async () => {
    expect(codigoDe(await autorizarCon())).toBe('datos_cambiados_al_autorizar');
    const vista = await huellaDe(base.autorizador, trasladoId);
    const cambio = await base.cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${base.destinoId}/entrega`, {
      entregaOrdenada: 'al_juzgado',
      receptorOrdenado: 'Juzgado de Familia',
      motivo: 'El oficio manda entregar al juzgado',
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);

    const bandeja = (await base.autorizador.get(`${BANDEJA}?estado=solicitada`)).cuerpo;
    const pendiente = bandeja.find((una: { tipo: string }) => una.tipo === 'cambiar_entrega');
    if (pendiente) {
      const resuelta = await base.autorizador.post(`${BANDEJA}/${pendiente.id}/resolver`, {
        decision: 'autorizar',
        revisoElDocumento: true,
      });
      expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
    }

    expect(codigoDe(await autorizarCon(vista))).toBe('datos_cambiados_al_autorizar');
  });

  it('las planillas calculadas se calculan otra vez tras autorizarlo y tras quitarlo', async () => {
    await calcular(base, planillaId);
    expect((await autorizarLiberacion(base.autorizador, trasladoId)).estado).toBe(200);
    expect(codigoDe(await aprobar(base, planillaId))).toBe('descuentos_cambiados_despues_de_calcular');

    await calcular(base, planillaId);
    const quitar = await base.cuenta.propietario.post(`${BANDEJA}/${trasladoId}/quitar`, {
      motivo: 'El juzgado aclaró su resolución',
    });
    expect((await resolverSolicitud(base.autorizador, quitar.cuerpo.id)).estado).toBe(200);
    expect(codigoDe(await aprobar(base, planillaId))).toBe('descuentos_cambiados_despues_de_calcular');
  });
});
