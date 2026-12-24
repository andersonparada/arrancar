/**
 * PL-EMB-1, cierre (`docs/modulos/diseno-planilla.md` §43.14): por qué no se devuelve y qué pasa al anular la planilla que
 * retuvo.
 */
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarLevantamiento, pedirDevolucion } from './soporte/devolucion-de-embargo.js';
import { RUTA_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  MOTIVO_DE_DEVOLUCION,
  autorizarDevolver,
  codigoDe,
  otraOrden,
  prepararEmbargoRetenido,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';

const entorno = usarEntornoApi();

const mensajeDe = (respuesta: { cuerpo: unknown }) =>
  (respuesta.cuerpo as { error: { mensaje: string } }).error.mensaje;
const resolucionesDe = (base: EmbargoRetenido) =>
  base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/resoluciones`);

describe('dos órdenes sobre el mismo dinero', () => {
  it('la devolución explica por qué queda retenido aunque las dos estén levantadas', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Dos levantadas');
    await otraOrden(base);
    const resolucionId = await registrarLevantamiento(base.cuenta.propietario, base.embargoId);
    const resumen = (await resolucionesDe(base)).cuerpo;
    const negada = await pedirDevolucion(base.cuenta.propietario, base.embargoId, { resolucionId, monto: '1.00' });

    expect(resumen.retenidoPorOtraOrden).toBe(true);
    expect(codigoDe(negada)).toBe('devolucion_excede_lo_devolvible');
    expect(mensajeDe(negada)).toContain('otra orden de embargo');
    expect(mensajeDe(negada)).toContain('instrucciones al juzgado');
  });
});

describe('se anula la planilla que retuvo', () => {
  it('la bandeja dice que la devolución autorizada ya no tiene dinero', async () => {
    const base = await prepararEmbargoRetenido(entorno, 'Planilla anulada');
    const autorizacionId = await autorizarDevolver(base, '40.00');
    const anulada = await base.aprobador.post(`${RUTA_DE_PLANILLAS}/${base.planillaId}/anular`, {
      motivo: MOTIVO_DE_DEVOLUCION,
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const bandeja = await base.autorizador.get('/api/planilla/autorizaciones-de-embargos');

    expect(bandeja.cuerpo).toContainEqual(expect.objectContaining({ id: autorizacionId, sinDineroQueDevolver: true }));
  });
});
