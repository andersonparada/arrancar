/** Las fechas de la finca: las de la referencia, corridas lo que se corre el lunes base. Funciones puras. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { FIESTAS_DE_LA_FINCA, habil, type CalendarioDeLaDemo } from '../calendario.js';
import { LUNES_DE_REFERENCIA } from './datos.js';

const UN_DIA = 86_400_000;

export interface PlanDeLaFinca {
  calendario: CalendarioDeLaDemo;
  dia: string;
  /** La fecha de inicio de la empresa en Arrancar. */
  inicio: string;
  /** Una fecha de la referencia, corrida: para lo que puede caer en cualquier día. */
  correr: (fecha: string) => string;
  /** La fecha corrida y en día hábil de la finca. */
  diaDe: (fecha: string) => string;
}

export function planDeLaFinca(calendario: CalendarioDeLaDemo): PlanDeLaFinca {
  const desfase = (Date.parse(calendario.lunesBase) - Date.parse(LUNES_DE_REFERENCIA)) / UN_DIA;
  const correr = (fecha: string) => sumarDias(fecha, desfase);
  return {
    calendario,
    dia: calendario.dia,
    inicio: calendario.inicioDeLaFinca,
    correr,
    diaDe: (fecha) => habil(correr(fecha), FIESTAS_DE_LA_FINCA),
  };
}

/** El último día de ese mes `AAAA-MM`. */
export const finDeMes = (mes: string): string => sumarDias(`${sumarDias(`${mes}-28`, 4).slice(0, 7)}-01`, -1);
