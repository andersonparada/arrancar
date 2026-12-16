import type { CondicionDeSalario } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import type { RelacionDeLaCadena } from './cadena-de-relaciones.drizzle.js';

type RelacionQueSeLiquida = Pick<RelacionDeLaCadena, 'id' | 'trabajadorId' | 'fechaDeInicio' | 'antiguedadDesde'>;

/** Las relaciones anteriores de la misma persona que siguen en la cadena de antigüedad de esta (§23.7.4), de la más antigua a la más reciente. */
function relacionesDeLaCadena(relacion: RelacionQueSeLiquida, delTrabajador: RelacionDeLaCadena[]) {
  return delTrabajador
    .filter((otra) => otra.trabajadorId === relacion.trabajadorId && otra.id !== relacion.id)
    .filter(
      (otra) => otra.fechaDeInicio < relacion.fechaDeInicio && (otra.fechaDeFin ?? '') >= relacion.antiguedadDesde,
    )
    .sort((a, b) => a.fechaDeInicio.localeCompare(b.fechaDeInicio));
}

/**
 * Las condiciones de esas relaciones anteriores, por id de la relación que se liquida (miden los períodos ya cerrados).
 * Salen del historial completo de la persona, sin alcance de localidad o grupo.
 */
export function condicionesDeLaCadena(
  relaciones: RelacionQueSeLiquida[],
  delTrabajador: RelacionDeLaCadena[],
): Map<string, CondicionDeSalario[]> {
  return new Map(
    relaciones.map((relacion) => [
      relacion.id,
      relacionesDeLaCadena(relacion, delTrabajador).flatMap((otra) => otra.condiciones),
    ]),
  );
}
