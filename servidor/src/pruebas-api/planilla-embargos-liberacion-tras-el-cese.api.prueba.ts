/** PL-EMB-1, paso 6a (§43.16 G): lo retenido después del cese no se entrega con la resolución que terminó la orden. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';
import { codigoDe } from './planilla-embargos-reintegro.soporte.js';
import {
  autorizarLiberacion,
  BANDEJA,
  lineaEnLaLista,
  pedirLiberacion,
  type LineaFrenada,
} from './planilla-embargos-liberacion.soporte.js';
import { prepararRetencion } from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
let base: LineaFrenada;
let reduccionId: string;

const antesDeLaPlanilla = { fecha: '2026-03-01', recibidaEl: '2026-03-01' };

beforeAll(async () => {
  base = { ...(await prepararRetencion(entorno, 'Retenido tras el cese')), delanteId: '' };
  const x = base.cuenta.propietario;
  reduccionId = await registrarLevantamiento(x, base.embargoId, {
    ...antesDeLaPlanilla,
    tipo: 'reduccion_o_aclaracion',
    destinoDeLoRetenido: null,
    firmeza: null,
  });
  const terminada = await x.post(`/api/planilla/descuentos/${base.embargoId}/terminar`, {
    motivo: 'El juzgado redujo la orden a nada',
    resolucionId: reduccionId,
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const pendientes = await base.autorizador.get(`${BANDEJA}?estado=solicitada`);
  expect((await resolverSolicitud(base.autorizador, pendientes.cuerpo[0].id)).estado).toBe(200);
});

describe('lo retenido después del cese', () => {
  it('no se paga como «sin disputa» ni se libera con la reducción que terminó la orden', async () => {
    const x = base.cuenta.propietario;
    const linea = await lineaEnLaLista(x, base.linea.id);

    const pedida = await pedirLiberacion(x, base, { resolucionId: reduccionId });

    expect(linea).toMatchObject({ enDisputa: base.linea.monto, sinDisputa: { monto: '0.00' } });
    expect(codigoDe(pedida)).toBe('liberacion_tras_el_cese');
  });

  it('se libera con una comunicación posterior que diga a quién va', async () => {
    const x = base.cuenta.propietario;
    const resolucionId = await registrarLevantamiento(x, base.embargoId, {
      tipo: 'sobre_lo_retenido',
      destinoDeLoRetenido: 'entregar_al_acreedor',
      firmeza: null,
    });
    const pedida = await pedirLiberacion(x, base, { resolucionId });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
    const detalle = await base.autorizador.get(`${BANDEJA}/${pedida.cuerpo.id}`);

    const autorizada = await autorizarLiberacion(base.autorizador, pedida.cuerpo.id);

    expect(detalle.cuerpo.loRevisado.trasElCese).toBe(true);
    // El propietario puso el receptor y registró la resolución: la autoriza la otra persona.
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
  });
});
