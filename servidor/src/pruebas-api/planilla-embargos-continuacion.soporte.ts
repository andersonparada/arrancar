/** PL-EMB-2: terminar un embargo con la reducción o aclaración y registrar la orden que lo continúa. */
import { expect } from 'vitest';
import { RUTA_DE_DESCUENTOS, embargoDe } from './planilla-descuentos.soporte.js';
import type { EmbargoRetenido } from './planilla-embargos-reintegro.soporte.js';
import { BANDEJA } from './planilla-embargos-liberacion.soporte.js';
import { registrarLevantamiento, resolverSolicitud } from './soporte/devolucion-de-embargo.js';

export const registrarReduccion = (base: EmbargoRetenido) =>
  registrarLevantamiento(base.cuenta.propietario, base.embargoId, {
    tipo: 'reduccion_o_aclaracion',
    destinoDeLoRetenido: null,
    firmeza: null,
  });

export async function terminarPorReduccion(base: EmbargoRetenido): Promise<void> {
  const resolucionId = await registrarReduccion(base);
  const { propietario } = base.cuenta;
  const terminada = await propietario.post(`${RUTA_DE_DESCUENTOS}/${base.embargoId}/terminar`, {
    motivo: 'El juzgado redujo el embargo',
    resolucionId,
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const bandeja = await propietario.get(`${BANDEJA}?estado=solicitada`);
  const pendientes = bandeja.cuerpo as Array<{ id: string; tipo: string }>;
  for (const { id, tipo } of pendientes) {
    if (tipo === 'terminar') expect((await resolverSolicitud(base.autorizador, id)).estado).toBe(200);
  }
}

/** La cifra nueva completa; el oficio es posterior a la recepción de la primera orden. */
export const continuar = (base: EmbargoRetenido, cambios: Record<string, unknown> = {}) =>
  base.cuenta.propietario.post(
    RUTA_DE_DESCUENTOS,
    embargoDe(base.escenario, {
      continuaAId: base.embargoId,
      expediente: '01234-2026-00001',
      fechaDeInicio: '2026-03-09',
      oficioFecha: '2026-03-03',
      ...cambios,
    }),
  );
