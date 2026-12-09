import type { NaturalezaDeLaLabor } from '../../../dominio/datos-de-puesto.js';
import type { DatosDeRelacion } from '../../../dominio/datos-de-relacion.js';
import type { SolicitudDeAltaRapida } from '../../dto/trabajador.dto.js';

/**
 * La relación del alta rápida: sin papeles todavía. Un puesto temporal da plazo fijo (por hecho si se describe el hecho,
 * si no por fecha) y uno permanente, indefinido; quien da el alta puede pedir otro tipo. La antigüedad es la ya revisada (por omisión, desde el inicio); con fecha de celebración el contrato es escrito.
 */
export function contratoDeAltaRapida(
  solicitud: SolicitudDeAltaRapida,
  naturalezaDelPuesto: NaturalezaDeLaLabor,
  antiguedad: { antiguedadDesde: string },
): DatosDeRelacion {
  const fechaDeCelebracion = solicitud.fechaDeCelebracion ?? null;
  const temporal = naturalezaDelPuesto === 'temporal';
  const tipoDeContrato = solicitud.tipoDeContrato ?? (temporal ? 'plazo_fijo' : 'indefinido');
  const aPlazoFijo = tipoDeContrato === 'plazo_fijo';
  const descripcionDelHecho = aPlazoFijo ? (solicitud.descripcionDelHecho ?? null) : null;
  return {
    fechaDeInicio: solicitud.fechaDeInicio,
    antiguedadDesde: antiguedad.antiguedadDesde,
    tipoDeContrato,
    modalidadDelPlazo: aPlazoFijo ? (descripcionDelHecho === null ? 'fecha' : 'hecho') : null,
    descripcionDelHecho,
    fechaDeFinEstimada: solicitud.fechaDeFinEstimada,
    contratoEscrito: fechaDeCelebracion !== null,
    fechaDeCelebracion,
    fechaDeEnvioADgt: null,
    constanciaVerbalEntregadaEn: null,
    observaciones: null,
  };
}
