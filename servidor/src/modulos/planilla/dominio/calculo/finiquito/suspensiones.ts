import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { inicioDeLaSemana } from '../calendario-de-calculo.js';
import type { AnotacionDeFiniquito } from './tipos.js';

const DIAS_DE_LA_SEMANA = 7;

const fechasDe = (desde: string, dias: number): string[] => Array.from({ length: dias }, (_, i) => sumarDias(desde, i));

/** Los días calendario que abarca una suspensión: desde su fecha, tantos como su cantidad (al menos uno). */
const diasQueAbarca = ({ fecha, cantidad }: AnotacionDeFiniquito): string[] =>
  fechasDe(fecha, Math.max(1, Math.ceil(Number(cantidad ?? 1))));

/**
 * Los días de descanso de las semanas con suspensión en las que no se pagó ningún día: van unidos a ella, así que seis días
 * anotados por semana valen lo mismo que siete suspendidos.
 */
function descansosNoPagados(
  suspensiones: readonly AnotacionDeFiniquito[],
  datos: { pagados: ReadonlySet<string>; divisor: number },
): string[] {
  return suspensiones.flatMap((suspension) =>
    diasQueAbarca(suspension).flatMap((dia) => {
      const semana = fechasDe(inicioDeLaSemana(dia, suspension.fechaAncla), DIAS_DE_LA_SEMANA);
      return semana.some((fecha) => datos.pagados.has(fecha)) ? [] : semana.slice(datos.divisor);
    }),
  );
}

/**
 * S: los días calendario suspendidos dentro de los rangos (la relación y el período), con o sin cobertura del IGSS, más el
 * descanso no pagado de esas semanas. Un día con algo pagado no cuenta: su salario ya está en la suma.
 */
export function diasSuspendidos(
  anotaciones: readonly AnotacionDeFiniquito[],
  datos: { rangos: readonly Periodo[]; divisorDelSeptimo: number },
): number {
  const suspensiones = anotaciones.filter(({ suspension }) => suspension);
  if (suspensiones.length === 0) return 0;
  const pagados = new Set(anotaciones.filter(({ suspension }) => !suspension).map(({ fecha }) => fecha));
  const candidatos = [
    ...suspensiones.flatMap(diasQueAbarca),
    ...descansosNoPagados(suspensiones, { pagados, divisor: datos.divisorDelSeptimo }),
  ];
  const cuentan = candidatos.filter(
    (fecha) => !pagados.has(fecha) && datos.rangos.some(({ desde, hasta }) => desde <= fecha && fecha <= hasta),
  );
  return new Set(cuentan).size;
}
