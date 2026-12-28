import { seLlevaPorAnimal } from '../dominio/especies.js';
import { POR_ANIMAL, type DatosDeManejo } from '../dominio/manejo-de-lote.js';
import type { DatosDeLote, DatosEditablesDeLote } from '../dominio/lote.js';
import type { SolicitudDeEdicionDeLote, SolicitudDeLote } from './dto/lote.dto.js';

/** Lo que la solicitud no dice del manejo se queda como estaba (`antes`). */
function datosDeManejo(solicitud: Partial<DatosDeManejo>, antes: DatosDeManejo): DatosDeManejo {
  const claves = Object.keys(POR_ANIMAL) as (keyof DatosDeManejo)[];
  return Object.fromEntries(
    claves.map((clave) => [clave, solicitud[clave] === undefined ? antes[clave] : solicitud[clave]]),
  ) as unknown as DatosDeManejo;
}

/** Convierte lo que se corrige de un lote en datos del dominio. */
export function datosEditablesDeLote(
  solicitud: SolicitudDeEdicionDeLote,
  antes: DatosDeManejo = POR_ANIMAL,
): DatosEditablesDeLote {
  const { codigo, nombre, finalidad, fechaDeInicio, pesoMetaKg, gdpMetaKg, fechaObjetivo, observaciones } = solicitud;
  const datos = { codigo, nombre, finalidad, fechaDeInicio, pesoMetaKg, gdpMetaKg, fechaObjetivo, observaciones };
  const { instalacionId } = solicitud;
  return { ...datos, ...datosDeManejo(solicitud, antes), ...(instalacionId === undefined ? {} : { instalacionId }) };
}

/** Convierte lo que llega del usuario al crear un lote en datos del dominio. */
export function datosDeLote(solicitud: SolicitudDeLote): DatosDeLote {
  const { especie, localidadId } = solicitud;
  // Sin decir el manejo, las aves van por cabezas: es como único se llevan (Excel sin la columna).
  const porOmision: DatosDeManejo = seLlevaPorAnimal(especie) ? POR_ANIMAL : { ...POR_ANIMAL, manejo: 'por_cabezas' };
  return { ...datosEditablesDeLote(solicitud, porOmision), especie, localidadId };
}
