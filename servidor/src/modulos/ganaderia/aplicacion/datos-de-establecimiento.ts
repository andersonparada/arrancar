import type { DatosDeEstablecimiento } from '../dominio/establecimiento.js';
import type { SolicitudDeEstablecimiento } from './dto/establecimiento.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeEstablecimiento(solicitud: SolicitudDeEstablecimiento): DatosDeEstablecimiento {
  return { ...solicitud };
}
