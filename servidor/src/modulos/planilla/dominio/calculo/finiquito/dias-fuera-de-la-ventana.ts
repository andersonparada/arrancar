import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { suspendidasDe } from './suspension-del-periodo.js';
import { diasDeLosRangos, rangosLaborados } from './tiempo-laborado.js';
import type { EntradaDeFiniquito, GoceDeVacaciones } from './tipos.js';

function fechasDelGoce({ desde, hasta }: GoceDeVacaciones): string[] {
  const fechas: string[] = [];
  for (let fecha = desde!; fecha <= hasta; fecha = sumarDias(fecha, 1)) fechas.push(fecha);
  return fechas;
}

/**
 * S ∪ G del promedio de las vacaciones, como conjunto de fechas: lo suspendido sin pago y lo gozado (su pago no está en la
 * base). Un día suspendido y gozado cuenta una vez. En aguinaldo y Bono 14 el pago del goce sí está en la base.
 */
export function fueraDeLasVacaciones(entrada: EntradaDeFiniquito): ReadonlySet<string> {
  const gozadas = entrada.goces
    .filter((goce) => goce.saleDeLaVentana === true && goce.desde !== undefined)
    .flatMap(fechasDelGoce);
  return gozadas.length === 0 ? suspendidasDe(entrada) : new Set([...suspendidasDe(entrada), ...gozadas]);
}

export interface DiasDeUnTramo {
  /** D: los días de relación del tramo. */
  dias: number;
  /** S ∪ G dentro de ellos. */
  fuera: number;
  /** De `fuera`, los de goce que no estaban ya suspendidos. */
  gozados: number;
}

const cuantasCaen = (fechas: ReadonlySet<string>, rangos: readonly Periodo[]): number =>
  [...fechas].filter((fecha) => rangos.some(({ desde, hasta }) => desde <= fecha && fecha <= hasta)).length;

export function diasDelTramoDeVacaciones(entrada: EntradaDeFiniquito, tramo: Periodo): DiasDeUnTramo {
  const laborados = rangosLaborados(tramo, entrada.cadena);
  const dias = diasDeLosRangos(laborados);
  const fuera = cuantasCaen(fueraDeLasVacaciones(entrada), laborados);
  const suspendidos = cuantasCaen(suspendidasDe(entrada), laborados);
  return { dias, fuera, gozados: fuera - suspendidos };
}
