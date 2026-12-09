import type { DatosDeGrupoDePago } from '../dominio/grupo-de-pago.js';
import type { SolicitudDeGrupoDePago } from './dto/grupo-de-pago.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeGrupoDePago(solicitud: SolicitudDeGrupoDePago): DatosDeGrupoDePago {
  return { ...solicitud };
}
