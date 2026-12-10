import type { DatosDeLote, DatosEditablesDeLote } from '../dominio/lote.js';
import type { SolicitudDeEdicionDeLote, SolicitudDeLote } from './dto/lote.dto.js';

/** Convierte lo que se corrige de un lote en datos del dominio. */
export function datosEditablesDeLote(solicitud: SolicitudDeEdicionDeLote): DatosEditablesDeLote {
  const { codigo, nombre, finalidad, fechaDeInicio, pesoMetaKg, gdpMetaKg, fechaObjetivo, observaciones } = solicitud;
  return { codigo, nombre, finalidad, fechaDeInicio, pesoMetaKg, gdpMetaKg, fechaObjetivo, observaciones };
}

/** Convierte lo que llega del usuario al crear un lote en datos del dominio. */
export function datosDeLote(solicitud: SolicitudDeLote): DatosDeLote {
  return { ...datosEditablesDeLote(solicitud), especie: solicitud.especie, localidadId: solicitud.localidadId };
}
