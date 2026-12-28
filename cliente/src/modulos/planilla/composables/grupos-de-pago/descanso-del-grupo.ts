/** El día de descanso de un grupo de pago como se dice en pantalla (0 es domingo, el último día de su semana). */

const NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;
const DOMINGO = 0;

const nombre = (dia: number): string => NOMBRES[((dia % 7) + 7) % 7]!;
const conMayuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Para el selector: la semana empezando por el domingo, que es lo acostumbrado. */
export const OPCIONES_DE_DESCANSO = NOMBRES.map((dia, valor) => ({ valor, texto: conMayuscula(dia) }));

/** Semanales y catorcenales parten de una fecha; los demás, del día de descanso. */
export const pideFecha = (periodicidad: string): boolean => periodicidad === 'semanal' || periodicidad === 'catorcenal';

/** El día de descanso que da el primer día de un período; `null` sin fecha. */
export const descansoDeLaFecha = (fecha: string): number | null =>
  fecha ? (new Date(`${fecha}T00:00:00Z`).getUTCDay() + 6) % 7 : null;

/** «domingo» o, con semana de cinco días, «sábado y domingo». */
export const diasQueDescansa = (dia: number, diasDeLaSemana: number): string =>
  diasDeLaSemana === 5 ? `${nombre(dia - 1)} y ${nombre(dia)}` : nombre(dia);

export const ayudaDelDescanso = (dia: number, diasDeLaSemana: number): string =>
  diasDeLaSemana === 5
    ? `Descansa ${diasQueDescansa(dia, diasDeLaSemana)}.`
    : `La semana de trabajo empieza el ${nombre(dia + 1)}.`;

/** Avisa, sin impedirlo, cuando la fecha deja el descanso en un día que no es domingo. */
export function avisoDelDescanso(fecha: string, diasDeLaSemana: number): string | null {
  const dia = descansoDeLaFecha(fecha);
  if (dia === null || dia === DOMINGO) return null;
  return `Con esa fecha descansa ${diasQueDescansa(dia, diasDeLaSemana)}, no el domingo: revise que sea así.`;
}
