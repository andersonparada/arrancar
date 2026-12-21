/**
 * El período del aguinaldo o del Bono 14 que paga una novedad de monto cuando no se dice cuál
 * (`docs/modulos/diseno-planilla.md` §26.7 punto 2 b). Las fechas las fija la ley (Decreto 76-78, art. 2; Decreto 42-92,
 * art. 3), así que la regla no es configurable; lo que sí se puede cambiar es el período escrito en cada novedad.
 */
export type PrestacionAnual = 'aguinaldo' | 'bono_14';

/** El mes en que empieza el período de cada prestación: diciembre y julio. */
const MES_DE_INICIO: Record<PrestacionAnual, number> = { aguinaldo: 12, bono_14: 7 };

const primeroDe = (prestacion: PrestacionAnual, anio: number): string =>
  `${String(anio).padStart(4, '0')}-${String(MES_DE_INICIO[prestacion]).padStart(2, '0')}-01`;

/** ¿La naturaleza del concepto es una de las dos prestaciones anuales? */
export function esPrestacionAnual(naturaleza: string | undefined): naturaleza is PrestacionAnual {
  return naturaleza === 'aguinaldo' || naturaleza === 'bono_14';
}

/**
 * El primer día del período que se propone para una novedad de la fecha dada:
 * - Aguinaldo: en diciembre, el que cerró el 30 de noviembre; en enero, el segundo 50 % del período ya cerrado (el que
 *   empezó dos años antes); de febrero a noviembre, el que corre (un anticipo).
 * - Bono 14: en julio, el que cerró el 30 de junio; de agosto a diciembre, el que corre; de enero a junio, el que corre
 *   (un anticipo).
 */
export function periodoPropuestoDeLaPrestacion(prestacion: PrestacionAnual, fecha: string): string {
  const anio = Number(fecha.slice(0, 4));
  const mes = Number(fecha.slice(5, 7));
  if (prestacion === 'aguinaldo') return primeroDe(prestacion, mes === 1 ? anio - 2 : anio - 1);
  return primeroDe(prestacion, mes >= 8 ? anio : anio - 1);
}
