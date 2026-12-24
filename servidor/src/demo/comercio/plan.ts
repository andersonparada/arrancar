/** Las fechas del comercio (punto 5): quién hace qué cada día. Funciones puras. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { jornadaDe, type CalendarioDeLaDemo } from '../calendario.js';
import { FIESTAS_DEL_COMERCIO } from './datos.js';

export interface MesDelComercio {
  /** `AAAA-MM`. */
  mes: string;
  /** 0 a 3: la posición en las tablas. */
  posicion: number;
  /** Los días en que la ferretería abre. */
  dias: string[];
}

export interface PlanDelComercio {
  dia: string;
  fechaDeInicio: string;
  /** La de los saldos iniciales: el día antes de empezar. */
  fechaDeApertura: string;
  meses: MesDelComercio[];
  /** El IGSS de diciembre, que solo entra si ya es su día de enero; `null` si todavía no. */
  cuotasDeEnero: string | null;
}

const DIA_DE_LAS_CUOTAS_DE_ENERO = 19;

function diasHabiles(mes: string): string[] {
  const dias: string[] = [];
  for (let fecha = `${mes}-01`; fecha.startsWith(mes); fecha = sumarDias(fecha, 1)) {
    if (jornadaDe(fecha, FIESTAS_DEL_COMERCIO) === 'completa') dias.push(fecha);
  }
  return dias;
}

function cuotasDeEnero(ultimoMes: string, dia: string): string | null {
  if (!ultimoMes.endsWith('-12')) return null;
  const enero = `${Number(ultimoMes.slice(0, 4)) + 1}-01-${DIA_DE_LAS_CUOTAS_DE_ENERO}`;
  return dia >= enero ? enero : null;
}

export function planDelComercio({ dia, mesesCompletos }: CalendarioDeLaDemo): PlanDelComercio {
  const meses = mesesCompletos.map((mes, posicion) => ({ mes, posicion, dias: diasHabiles(mes) }));
  const fechaDeInicio = `${mesesCompletos[0]}-01`;
  return {
    dia,
    fechaDeInicio,
    fechaDeApertura: sumarDias(fechaDeInicio, -1),
    meses,
    cuotasDeEnero: cuotasDeEnero(mesesCompletos[mesesCompletos.length - 1]!, dia),
  };
}

/** El último día que abre cada mes. */
export const ultimoDia = ({ dias }: MesDelComercio): string => dias[dias.length - 1]!;

/** El día hábil número `n` del mes (desde 0). */
export const diaNumero = ({ dias }: MesDelComercio, n: number): string => dias[Math.min(n, dias.length - 1)]!;

/** El último día hábil del mes que no pasa del día `tope`. */
export function habilHasta({ dias, mes }: MesDelComercio, tope: number): string {
  const limite = `${mes}-${String(tope).padStart(2, '0')}`;
  return [...dias].reverse().find((fecha) => fecha <= limite)!;
}
