import type { DatosDeRaza } from '../dominio/raza.js';
import type { SolicitudDeRaza } from './dto/raza.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeRaza(solicitud: SolicitudDeRaza): DatosDeRaza {
  return { ...solicitud };
}
