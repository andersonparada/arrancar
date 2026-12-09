import type { DatosDeRubro } from '../dominio/rubro.js';
import type { SolicitudDeRubro } from './dto/rubro.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeRubro(solicitud: SolicitudDeRubro): DatosDeRubro {
  return { ...solicitud };
}
