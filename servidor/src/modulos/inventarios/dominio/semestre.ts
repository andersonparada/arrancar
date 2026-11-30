import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { ultimoDiaDelMes } from './cierre/meses.js';

export interface CorteDeSemestre {
  /** El mes (`aaaa-mm-01`) cuyo cierre es el corte: junio o diciembre. */
  periodo: string;
  /** El último día del semestre: 30 de junio o 31 de diciembre. */
  fin: string;
  /** El primer día del semestre. */
  inicio: string;
}

/** El semestre pedido no existe: el año es de cuatro cifras y el semestre es 1 o 2. */
export class SemestreInvalido extends DatoInvalido {
  readonly codigo = 'semestre_invalido';
}

/** Los cortes del reporte semestral de la SAT: 30 de junio (semestre 1) y 31 de diciembre (semestre 2). */
export function corteDelSemestre(anio: number, semestre: number): CorteDeSemestre {
  if (!Number.isInteger(anio) || anio < 1900 || anio > 9999) throw new SemestreInvalido('El año no es válido.');
  if (semestre !== 1 && semestre !== 2) {
    throw new SemestreInvalido('El semestre es 1 (enero a junio) o 2 (julio a diciembre).');
  }
  const periodo = `${anio}-${semestre === 1 ? '06' : '12'}-01`;
  return { periodo, fin: ultimoDiaDelMes(periodo), inicio: `${anio}-${semestre === 1 ? '01' : '07'}-01` };
}

/** Si `fecha` es el último día de su mes, el período (`aaaa-mm-01`) del mes; si no, `null`. */
export function mesCompletoQueTerminaEn(fecha: string): string | null {
  const periodo = `${fecha.slice(0, 7)}-01`;
  return ultimoDiaDelMes(periodo) === fecha ? periodo : null;
}
