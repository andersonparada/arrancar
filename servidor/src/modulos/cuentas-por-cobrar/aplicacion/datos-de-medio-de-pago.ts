import type { DatosDeMedioDePago } from '../dominio/medio-de-pago.js';
import type { SolicitudDeMedioDePago } from './dto/medio-de-pago.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeMedioDePago(solicitud: SolicitudDeMedioDePago): DatosDeMedioDePago {
  return { ...solicitud };
}
