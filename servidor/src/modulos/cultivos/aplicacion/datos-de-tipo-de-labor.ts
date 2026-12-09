import type { DatosDeTipoDeLabor } from '../dominio/tipo-de-labor.js';
import type { SolicitudDeTipoDeLabor } from './dto/tipo-de-labor.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeTipoDeLabor(solicitud: SolicitudDeTipoDeLabor): DatosDeTipoDeLabor {
  return { ...solicitud };
}
