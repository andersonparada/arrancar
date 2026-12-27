/** PL-EMB-2b: devolver lo de una orden cubierta que el juzgado ya levantó no la reabre. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import {
  autorizarDevolver,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();
const BANDEJA = '/api/planilla/autorizaciones-de-embargos';

let porResolucion: EmbargoRetenido;
let trasElCese: EmbargoRetenido;

beforeAll(async () => {
  porResolucion = await prepararEmbargoRetenido(entorno, 'Levantada con resolucion', { montoTotal: '100.00' });
  trasElCese = await prepararEmbargoRetenido(entorno, 'Levantada antes de retener', { montoTotal: '100.00' });
});

const ficha = async (base: EmbargoRetenido) =>
  (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`)).cuerpo;

/** Lo pide quien administra por lo retenido tras el cese y lo autoriza otra persona. */
async function autorizarLoDeMas(base: EmbargoRetenido, resolucionId: string): Promise<void> {
  const pedida = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/devoluciones`, {
    causa: 'tras_el_cese',
    resolucionId,
    documentoDeRespaldo: 'Levantamiento L-1',
    motivo: 'Se retuvo cuando la orden ya no regía',
  });
  expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(201);
  const solicitud = `${BANDEJA}/${pedida.cuerpo.id as string}`;
  const vista = await base.autorizador.get(solicitud);
  const autorizada = await base.autorizador.post(`${solicitud}/resolver`, {
    decision: 'autorizar',
    revisoElDocumento: true,
    huellaDeLoRevisado: vista.cuerpo.loRevisado.huellaDeLoRevisado,
  });
  expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
}

describe('devolver lo de una orden cubierta y levantada', () => {
  it('con la resolución que manda devolver, sigue terminada', async () => {
    expect(await ficha(porResolucion)).toMatchObject({ estado: 'terminado' });
    await autorizarDevolver(porResolucion, '100.00');

    const devuelta = await reintegrarEmbargo(porResolucion, { monto: '100.00' });

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await ficha(porResolucion)).toMatchObject({ estado: 'terminado' });
  });

  it('lo retenido tras el cese se devuelve aunque el levantamiento mande entregar lo anterior', async () => {
    const resolucionId = await registrarLevantamiento(trasElCese.cuenta.propietario, trasElCese.embargoId, {
      dejaDeRetenerDesde: '2026-01-02',
      destinoDeLoRetenido: 'entregar_al_acreedor',
    });
    await autorizarLoDeMas(trasElCese, resolucionId);

    const devuelta = await reintegrarEmbargo(trasElCese, { monto: '100.00' });

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    expect(await ficha(trasElCese)).toMatchObject({ estado: 'terminado' });
  });
});
