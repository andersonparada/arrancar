import type { Fraccion } from '../dominio/calculo/fraccion.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';

/** El salario de cada día a partir de los tramos con el mismo salario. */
export const diarioPorFecha = (
  tramos: readonly { desde: string; dias: number; diario: Fraccion }[],
): [string, Fraccion][] =>
  tramos.flatMap(({ desde, dias, diario }) =>
    Array.from({ length: dias }, (_, i): [string, Fraccion] => [sumarDias(desde, i), diario]),
  );
