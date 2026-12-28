import type { RelacionEnCadena } from '../../dominio/calculo/finiquito/tipos.js';
import type { CondicionDeSalario } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import type { RelacionDeLaCadena } from './cadena-de-relaciones.drizzle.js';

type RelacionQueSeLiquida = Pick<
  RelacionDeLaCadena,
  'id' | 'trabajadorId' | 'fechaDeInicio' | 'fechaDeFin' | 'antiguedadDesde'
>;

/** Las relaciones anteriores de la misma persona que siguen en la cadena de antigüedad de esta (§23.7.4), de la más antigua a la más reciente. */
function relacionesDeLaCadena(relacion: RelacionQueSeLiquida, delTrabajador: RelacionDeLaCadena[]) {
  return delTrabajador
    .filter((otra) => otra.trabajadorId === relacion.trabajadorId && otra.id !== relacion.id)
    .filter(
      (otra) => otra.fechaDeInicio < relacion.fechaDeInicio && (otra.fechaDeFin ?? '') >= relacion.antiguedadDesde,
    )
    .sort((a, b) => a.fechaDeInicio.localeCompare(b.fechaDeInicio));
}

/** ¿La otra relación es posterior y heredó la antigüedad desde antes de que esta terminara? */
const laHeredoDespues = (otra: RelacionDeLaCadena, relacion: RelacionQueSeLiquida): boolean =>
  otra.fechaDeInicio > relacion.fechaDeInicio && otra.antiguedadDesde <= (relacion.fechaDeFin ?? '9999-12-31');

/**
 * Las relaciones de la cadena de cada una, contándose ella: las anteriores que siguen en su antigüedad y las posteriores
 * que la heredaron. Solo lo pagado por ellas resta, y sus huecos no cuentan como tiempo laborado.
 */
export function relacionesEnCadena(
  relaciones: RelacionQueSeLiquida[],
  delTrabajador: RelacionDeLaCadena[],
): Map<string, RelacionEnCadena[]> {
  return new Map(
    relaciones.map((relacion) => {
      const posteriores = delTrabajador.filter(
        (otra) => otra.trabajadorId === relacion.trabajadorId && laHeredoDespues(otra, relacion),
      );
      const todas = [...relacionesDeLaCadena(relacion, delTrabajador), relacion, ...posteriores];
      return [
        relacion.id,
        todas.map((otra) => ({ relacionId: otra.id, desde: otra.fechaDeInicio, hasta: otra.fechaDeFin })),
      ];
    }),
  );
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
