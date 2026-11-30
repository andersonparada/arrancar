import type { DatosDeAutorizacionDelLibro } from '../dominio/autorizacion-del-libro.js';
import type { SolicitudDeAutorizacionDelLibro } from './dto/autorizacion-del-libro.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeAutorizacionDelLibro(solicitud: SolicitudDeAutorizacionDelLibro): DatosDeAutorizacionDelLibro {
  return { ...solicitud };
}
