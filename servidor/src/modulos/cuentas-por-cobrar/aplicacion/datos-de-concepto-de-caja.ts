import type { DatosDeConceptoDeCaja } from '../dominio/concepto-de-caja.js';
import type { SolicitudDeConceptoDeCaja } from './dto/concepto-de-caja.dto.js';

/** Convierte lo que llega del usuario en datos del dominio. */
export function datosDeConceptoDeCaja(solicitud: SolicitudDeConceptoDeCaja): DatosDeConceptoDeCaja {
  return { ...solicitud };
}
