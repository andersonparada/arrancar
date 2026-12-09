import type { DatosDeFierro } from '../dominio/fierro.js';
import type { SolicitudDeFierro } from './dto/fierro.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeFierro(solicitud: SolicitudDeFierro): DatosDeFierro {
  return { ...solicitud };
}
