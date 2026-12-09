import type { NaturalezaDeLaLabor } from '../../../dominio/datos-de-puesto.js';
import type { DatosDeRelacion } from '../../../dominio/datos-de-relacion.js';
import type { SolicitudDeAltaRapida } from '../../dto/trabajador.dto.js';

/**
 * La relación del alta rápida: sin papeles todavía. Un puesto temporal da plazo fijo (por hecho si se describe el hecho,
 * si no por fecha) y uno permanente, indefinido; quien da el alta puede pedir otro tipo. La antigüedad corre desde el inicio.
 */
export function contratoDeAltaRapida(
  solicitud: SolicitudDeAltaRapida,
  naturalezaDelPuesto: NaturalezaDeLaLabor,
): DatosDeRelacion {
  const temporal = naturalezaDelPuesto === 'temporal';
  const tipoDeContrato = solicitud.tipoDeContrato ?? (temporal ? 'plazo_fijo' : 'indefinido');
  const aPlazoFijo = tipoDeContrato === 'plazo_fijo';
  const descripcionDelHecho = aPlazoFijo ? (solicitud.descripcionDelHecho ?? null) : null;
  return {
    fechaDeInicio: solicitud.fechaDeInicio,
    antiguedadDesde: solicitud.fechaDeInicio,
    tipoDeContrato,
    modalidadDelPlazo: aPlazoFijo ? (descripcionDelHecho === null ? 'fecha' : 'hecho') : null,
    descripcionDelHecho,
    fechaDeFinEstimada: solicitud.fechaDeFinEstimada,
    contratoEscrito: false,
    fechaDeCelebracion: null,
    fechaDeEnvioADgt: null,
    constanciaVerbalEntregadaEn: null,
    observaciones: null,
  };
}
