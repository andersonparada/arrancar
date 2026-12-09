import type { DatosDeCultivo } from '../dominio/cultivo.js';
import type { SolicitudDeCultivo } from './dto/cultivo.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeCultivo(solicitud: SolicitudDeCultivo): DatosDeCultivo {
  return { ...solicitud };
}
