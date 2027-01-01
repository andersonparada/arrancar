/** Las cuatro semanas de la quesería: tinas de lunes, miércoles y viernes y lo que pasa con cada una. Puro. */
import { diaDeLaSemana, sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { jornadaDe, type CalendarioDeLaDemo } from '../calendario.js';
import { FIESTAS_DE_LA_QUESERIA, RENDIMIENTOS, type Rendimiento } from './datos.js';

const DIAS_DE_HISTORIA = 28;
/** Lunes, miércoles y viernes. */
const DIAS_DE_TINA: ReadonlySet<number> = new Set([1, 3, 5]);

export interface Tina {
  fecha: string;
  rendimiento: Rendimiento;
}

export interface PlanDeLaQueseria {
  /** El día en que se enseña: trae la leche comprada y la tina sin anotar. */
  dia: string;
  /** El primer día del mes anterior: desde ahí lleva la empresa sus cuentas, y ese mes queda cerrado. */
  fechaDeInicio: string;
  fechaDeApertura: string;
  tinas: Tina[];
}

/** El lunes de la semana de la fecha. */
export const semanaDe = (fecha: string): string => sumarDias(fecha, -((diaDeLaSemana(fecha) + 6) % 7));

export function primerDiaDelMesAnterior(dia: string): string {
  const [anio, mes] = [Number(dia.slice(0, 4)), Number(dia.slice(5, 7))];
  return new Date(Date.UTC(anio, mes - 2, 1)).toISOString().slice(0, 10);
}

function diasDeTina(dia: string): string[] {
  return Array.from({ length: DIAS_DE_HISTORIA }, (_, i) => sumarDias(dia, i - DIAS_DE_HISTORIA)).filter(
    (fecha) => DIAS_DE_TINA.has(diaDeLaSemana(fecha)) && jornadaDe(fecha, FIESTAS_DE_LA_QUESERIA) === 'completa',
  );
}

export function planDeLaQueseria({ dia }: Pick<CalendarioDeLaDemo, 'dia'>): PlanDeLaQueseria {
  const fechaDeInicio = primerDiaDelMesAnterior(dia);
  return {
    dia,
    fechaDeInicio,
    fechaDeApertura: sumarDias(fechaDeInicio, -1),
    tinas: diasDeTina(dia).map((fecha, i) => ({ fecha, rendimiento: RENDIMIENTOS[i % RENDIMIENTOS.length]! })),
  };
}

/** El siguiente día en que se trabaja. */
export function siguienteDia(fecha: string): string {
  let candidata = sumarDias(fecha, 1);
  while (jornadaDe(candidata, FIESTAS_DE_LA_QUESERIA) === null) candidata = sumarDias(candidata, 1);
  return candidata;
}
