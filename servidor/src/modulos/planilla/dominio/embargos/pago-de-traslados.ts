/** El pago de lo que pasó de otras órdenes a una: un renglón por traslado, con la línea de donde salió. */
import { COINCIDENCIAS_AL_PAGAR } from './datos-de-pago-de-retencion.js';
import { PagoDeRetencionInvalido } from './errores-de-pago-de-retencion.js';
import type { PagoPreparado } from './preparar-pago-de-retencion.js';

export interface TrasladoPorPagar {
  autorizacionId: string;
  lineaId: string;
  descuentoId: string;
  beneficiarioId: string;
  localidadId: string;
  grupoDePagoId: string;
  porPagarCentavos: number;
  coincidencias: readonly string[];
}

/** @throws PagoDeRetencionInvalido si no son todos de la misma orden. */
export function pagoDeTraslados(traslados: readonly TrasladoPorPagar[]): PagoPreparado {
  const primero = traslados[0]!;
  if (traslados.some(({ descuentoId }) => descuentoId !== primero.descuentoId)) {
    throw new PagoDeRetencionInvalido('Un pago de embargo lleva lo de una sola orden.');
  }
  const hechas = new Set(traslados.flatMap(({ coincidencias }) => coincidencias));
  return {
    deEmbargo: true,
    beneficiarioId: primero.beneficiarioId,
    descuentoId: primero.descuentoId,
    montoCentavos: traslados.reduce((suma, { porPagarCentavos }) => suma + porPagarCentavos, 0),
    coincidencias: COINCIDENCIAS_AL_PAGAR.filter((coincidencia) => hechas.has(coincidencia)),
    separacion: 'cumplida',
    motivoDeSeparacion: null,
    renglones: traslados.map((traslado) => ({
      lineaId: traslado.lineaId,
      descuentoId: traslado.descuentoId,
      localidadId: traslado.localidadId,
      grupoDePagoId: traslado.grupoDePagoId,
      montoCentavos: traslado.porPagarCentavos,
      enDisputaCentavos: 0,
      autorizacionId: traslado.autorizacionId,
    })),
  };
}
