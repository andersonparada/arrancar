/**
 * PL-EMB-1, revisión del cierre (`docs/modulos/diseno-planilla.md` §43.6 y §43.14): solo el levantamiento registrado en
 * la ficha de una orden dice que se deje de retener; una reducción o aclaración no, y nombrar no es levantar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { levantamiento } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { otraOrden, prepararEmbargoRetenido, type EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();

const resolucionesDe = (base: EmbargoRetenido) =>
  base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`);

describe('lo que no levanta la orden', () => {
  let base: EmbargoRetenido;
  let otraId: string;

  const terminacionDe = async (descuentoId: string) =>
    (await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${descuentoId}/resoluciones`)).cuerpo.terminacion;
  const registrar = (cambios: Record<string, unknown>) =>
    base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`, levantamiento(cambios));

  beforeAll(async () => {
    base = await prepararEmbargoRetenido(entorno, 'No levanta');
    otraId = (await otraOrden(base)).id;
  });

  it('una reducción o aclaración no manda dejar de retener, aunque sirva para terminar', async () => {
    const respuesta = await registrar({
      tipo: 'reduccion_o_aclaracion',
      destinoDeLoRetenido: null,
      firmeza: null,
    });
    const resumen = (await resolucionesDe(base)).cuerpo;

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.terminacion).toBeNull();
    expect(resumen.terminacion).toBeNull();
    expect(resumen.resoluciones).toMatchObject([{ sirveParaTerminar: true }]);
  });

  it('nombrar no es levantar: la orden solo nombrada no ofrece terminarse', async () => {
    const respuesta = await registrar({
      numero: 'L-2',
      favoreceAEsta: false,
      otrasOrdenes: [{ descuentoId: otraId, favorecida: true }],
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await terminacionDe(base.embargoId)).toBe('por_autorizar');
    expect(await terminacionDe(otraId)).toBeNull();
  });
});
