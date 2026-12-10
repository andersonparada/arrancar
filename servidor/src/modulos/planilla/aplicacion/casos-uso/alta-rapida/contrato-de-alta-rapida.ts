import type { NaturalezaDeLaLabor } from '../../../dominio/datos-de-puesto.js';
import type { DatosDeRelacion } from '../../../dominio/datos-de-relacion.js';
import type { SolicitudDeAltaRapida } from '../../dto/trabajador.dto.js';

/** Lo que el puesto y la empresa dicen del plazo cuando quien da el alta no pide un tipo de contrato. */
interface PropuestaDePlazo {
  naturalezaDelPuesto: NaturalezaDeLaLabor;
  /** `planilla.contratos.modalidad_temporal_predeterminada`. */
  modalidadTemporal: 'hecho' | 'fecha';
}

/** El tipo de contrato: el pedido o, sin pedido, plazo fijo para un puesto temporal e indefinido para los demás. */
function tipoDeContratoDe(solicitud: SolicitudDeAltaRapida, propuesta: PropuestaDePlazo) {
  if (solicitud.tipoDeContrato) return { tipoDeContrato: solicitud.tipoDeContrato, propuesto: false };
  const temporal = propuesta.naturalezaDelPuesto === 'temporal';
  return { tipoDeContrato: temporal ? ('plazo_fijo' as const) : ('indefinido' as const), propuesto: temporal };
}

/** El tipo y la modalidad del plazo según lo pedido, la naturaleza del puesto y el predeterminado de la empresa. */
function plazoDeAltaRapida(solicitud: SolicitudDeAltaRapida, propuesta: PropuestaDePlazo) {
  const { tipoDeContrato, propuesto } = tipoDeContratoDe(solicitud, propuesta);
  if (tipoDeContrato !== 'plazo_fijo') return { tipoDeContrato, modalidadDelPlazo: null, descripcionDelHecho: null };
  const descripcionDelHecho = solicitud.descripcionDelHecho ?? null;
  const porHecho = descripcionDelHecho !== null || (propuesto && propuesta.modalidadTemporal === 'hecho');
  return { tipoDeContrato, modalidadDelPlazo: porHecho ? ('hecho' as const) : ('fecha' as const), descripcionDelHecho };
}

/**
 * La relación del alta rápida: sin papeles todavía. Un puesto temporal sin tipo pedido da plazo fijo con la modalidad
 * predeterminada de la empresa: por hecho (por omisión, pide `descripcionDelHecho`, para no dar pie a la presunción de
 * contrato indefinido del art. 84) o por fecha; uno permanente, indefinido. Con un tipo pedido, el plazo fijo es por hecho
 * si se describe el hecho y por fecha si no. La antigüedad es la ya revisada; con fecha de celebración el contrato es escrito.
 */
export function contratoDeAltaRapida(
  solicitud: SolicitudDeAltaRapida,
  propuesta: PropuestaDePlazo,
  antiguedad: { antiguedadDesde: string },
): DatosDeRelacion {
  const fechaDeCelebracion = solicitud.fechaDeCelebracion ?? null;
  return {
    fechaDeInicio: solicitud.fechaDeInicio,
    antiguedadDesde: antiguedad.antiguedadDesde,
    ...plazoDeAltaRapida(solicitud, propuesta),
    fechaDeFinEstimada: solicitud.fechaDeFinEstimada,
    contratoEscrito: fechaDeCelebracion !== null,
    fechaDeCelebracion,
    fechaDeEnvioADgt: null,
    constanciaVerbalEntregadaEn: null,
    observaciones: null,
  };
}
