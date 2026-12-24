/** PL-EMB-1, paso 5a (§43.16 G, «5a, salidas»): la orden registrada dos veces y lo calculado mientras tanto. */
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, planillaConDias } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { aprobarSemana, calcular, otraOrden } from './planilla-embargos-reintegro.soporte.js';
import { pagar, prepararRetencion, type Linea, type Retencion } from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';

const pendiente = async (base: Retencion, tipo: string) => {
  const bandeja = await base.cuenta.propietario.get(`${BANDEJA}?estado=solicitada`);
  return (bandeja.cuerpo as Array<{ id: string; tipo: string; retirarDejaFrenado: boolean }>).find(
    (solicitud) => solicitud.tipo === tipo,
  )!;
};

const enDisputa = (planillaId: string, descuentoId: string) =>
  comoPropietario<{ monto: string; monto_en_disputa: string }>(
    `select l.monto, l.monto_en_disputa from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.descuento_programado_id = $2 and r.vigente`,
    [planillaId, descuentoId],
  );

const pedirPorError = (base: Retencion) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/terminar`, {
    motivo: 'La orden se registró dos veces',
    porErrorDeRegistro: true,
  });

/** Pide el error de registro y aprueba una semana mientras está pedido. */
async function retenidoMientrasSePide(base: Retencion, numero: number) {
  expect((await pedirPorError(base)).estado).toBe(200);
  const { id } = await pendiente(base, 'terminar_por_error');
  const semana = await aprobarSemana(base, numero);
  const [linea] = await comoPropietario<Linea>(
    `select l.* from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
      where r.planilla_id = $1 and l.descuento_programado_id = $2`,
    [semana, base.embargoId],
  );
  return { solicitudId: id, linea: linea! };
}

describe('la orden registrada dos veces y ya retenida', () => {
  it('pedida por uno, lo nuevo de la mala queda frenado; autorizada por otro, la buena queda sin disputa', async () => {
    const base = await prepararRetencion(entorno, 'Orden doble');
    const buena = await otraOrden(base);
    expect((await pedirPorError(base)).estado).toBe(200);
    const solicitud = await pendiente(base, 'terminar_por_error');
    const propia = await base.cuenta.propietario.post(`${BANDEJA}/${solicitud.id}/resolver`, {
      decision: 'autorizar',
      revisoElDocumento: true,
    });
    expect(propia.estado).not.toBe(200);

    const antes = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 1 });
    await calcular(base, antes);
    const [mala] = await enDisputa(antes, base.embargoId);
    expect(mala!.monto_en_disputa).toBe(mala!.monto);
    await base.cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${antes}/anular`, { motivo: 'Solo para la prueba' });

    const autorizada = await base.autorizador.post(`${BANDEJA}/${solicitud.id}/resolver`, {
      decision: 'autorizar',
      revisoElDocumento: true,
    });
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    await expect(pagar(base)).rejects.toThrow();
    const despues = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 2 });
    await calcular(base, despues);
    expect(await enDisputa(despues, base.embargoId)).toEqual([]);
    const [libre] = await enDisputa(despues, buena.id);
    expect(libre!.monto_en_disputa).toBe('0.00');
  });
});

describe('lo calculado mientras el error de registro estaba pedido', () => {
  it('al retirarlo sigue frenado; si otra persona lo rechaza, se puede pagar', async () => {
    const base = await prepararRetencion(entorno, 'Error retirado');
    const retirado = await retenidoMientrasSePide(base, 1);
    await base.cuenta.propietario.post(`${BANDEJA}/${retirado.solicitudId}/retirar`, {});
    await expect(pagar({ ...base, linea: retirado.linea })).rejects.toThrow();

    const rechazado = await retenidoMientrasSePide(base, 2);
    const respuesta = await base.autorizador.post(`${BANDEJA}/${rechazado.solicitudId}/resolver`, {
      decision: 'rechazar',
      motivo: 'La orden sí es suya',
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    await expect(pagar({ ...base, linea: rechazado.linea })).resolves.toEqual(expect.any(String));
  });
});
