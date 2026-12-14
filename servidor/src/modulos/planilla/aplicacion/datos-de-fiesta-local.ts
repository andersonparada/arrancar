import type { DatosDeFiestaLocal } from '../dominio/fiesta-local.js';
import type { SolicitudDeFiestaLocal } from './dto/fiesta-local.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeFiestaLocal(solicitud: SolicitudDeFiestaLocal): DatosDeFiestaLocal {
  return { ...solicitud };
}
