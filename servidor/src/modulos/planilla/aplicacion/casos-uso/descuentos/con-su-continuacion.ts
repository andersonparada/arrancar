import { continuacionDe, type Continuacion } from '../../../dominio/embargos/continuacion.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import type { SolicitudDeDescuento } from '../../dto/descuento.dto.js';
import type { ConsultasDeContinuaciones } from '../../puertos/puertos-de-ordenes.js';

export interface ConContinuacion {
  solicitud: SolicitudDeDescuento;
  continuacion: Continuacion | null;
}

/**
 * Si la solicitud continúa a una orden, conserva la fecha en que se recibió la primera: se escribe la cifra nueva
 * completa y lo ya retenido por la cadena lo descuenta el cálculo.
 * @throws DescuentoInvalido o ContinuacionInvalida
 */
export async function conSuContinuacion(
  consultas: Pick<ConsultasDeContinuaciones, 'porContinuar'>,
  solicitud: SolicitudDeDescuento,
): Promise<ConContinuacion> {
  const { continuaAId, clase } = solicitud;
  if (!continuaAId) return { solicitud, continuacion: null };
  if (!esEmbargo(clase)) throw new DescuentoInvalido('Solo un embargo continúa a otra orden.');
  const continuacion = continuacionDe(await consultas.porContinuar(continuaAId), solicitud);
  return { solicitud: { ...solicitud, fechaDeNotificacion: continuacion.fechaDeNotificacion }, continuacion };
}
