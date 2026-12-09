import type { DatosDeProductoSanitario } from '../dominio/producto-sanitario.js';
import type { SolicitudDeProductoSanitario } from './dto/producto-sanitario.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeProductoSanitario(solicitud: SolicitudDeProductoSanitario): DatosDeProductoSanitario {
  return { ...solicitud };
}
