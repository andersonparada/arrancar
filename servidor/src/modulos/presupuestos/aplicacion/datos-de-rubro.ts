import type { DatosDeRubro } from '../dominio/rubro.js';
import type { SolicitudDeCambioDeRubro } from './dto/rubro.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeRubro(solicitud: SolicitudDeCambioDeRubro): DatosDeRubro {
  const { motivo: _motivo, ...datos } = solicitud as SolicitudDeCambioDeRubro;
  return datos;
}
