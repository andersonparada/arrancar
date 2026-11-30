import type { DatosDeProducto } from '../dominio/producto.js';
import type { SolicitudDeProducto } from './dto/producto.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeProducto(solicitud: SolicitudDeProducto): DatosDeProducto {
  return { ...solicitud, componentes: solicitud.componentes.map((c) => ({ ...c })) };
}
