import type { DatosDeDestino } from '../dominio/destino.js';
import type { SolicitudDeDestino } from './dto/destino.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeDestino(solicitud: SolicitudDeDestino): DatosDeDestino {
  return { ...solicitud };
}
