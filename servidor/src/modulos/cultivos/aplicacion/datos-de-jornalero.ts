import { crearSiHayTexto } from '../../core/compartido/dominio/objeto-valor.js';
import { Dpi } from '../../core/compartido/dominio/objetos-valor/dpi.js';
import type { DatosDeJornalero } from '../dominio/jornalero.js';
import type { SolicitudDeJornalero } from './dto/jornalero.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeJornalero(solicitud: SolicitudDeJornalero): DatosDeJornalero {
  return { ...solicitud, dpi: crearSiHayTexto(solicitud.dpi, Dpi.crear) };
}
