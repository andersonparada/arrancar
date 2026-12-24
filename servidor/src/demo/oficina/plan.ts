/** Las fechas de la oficina (punto 5): qué meses lleva cada empresa y sus días hábiles. Funciones puras. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { habil, jornadaDe, type CalendarioDeLaDemo } from '../calendario.js';
import { FIESTAS_DE_LA_OFICINA, type EmpresaDeLaOficina } from './datos.js';

export interface MesDeLaOficina {
  /** `AAAA-MM`. */
  mes: string;
  /** 0 en el primer mes de la empresa. */
  posicion: number;
  esUltimo: boolean;
  desde: string;
  hasta: string;
}

export interface PlanDeLaOficina {
  dia: string;
  fechaDeInicio: string;
  /** La de los saldos iniciales: el día antes de empezar. */
  fechaDeApertura: string;
  meses: MesDeLaOficina[];
}

const finDe = (mes: string): string => sumarDias(`${sumarDias(`${mes}-28`, 4).slice(0, 7)}-01`, -1);

export function planDeLaOficina(
  { dia, mesesCompletos }: CalendarioDeLaDemo,
  empresa: Pick<EmpresaDeLaOficina, 'meses'>,
): PlanDeLaOficina {
  const suyos = mesesCompletos.slice(-empresa.meses);
  const meses = suyos.map((mes, posicion) => ({
    mes,
    posicion,
    esUltimo: posicion === suyos.length - 1,
    desde: `${mes}-01`,
    hasta: finDe(mes),
  }));
  const fechaDeInicio = meses[0]!.desde;
  return { dia, fechaDeInicio, fechaDeApertura: sumarDias(fechaDeInicio, -1), meses };
}

/** El primer día hábil del mes que no sea anterior al día `n`. */
export function habilDesde(mes: string, n: number): string {
  let fecha = `${mes}-${String(n).padStart(2, '0')}`;
  while (jornadaDe(fecha, FIESTAS_DE_LA_OFICINA) !== 'completa') fecha = sumarDias(fecha, 1);
  return fecha;
}

/** El último día hábil del mes. */
export const ultimoHabil = ({ hasta }: MesDeLaOficina): string => habil(hasta, FIESTAS_DE_LA_OFICINA);

/** El mes que sigue a `AAAA-MM`. */
export const mesSiguiente = (mes: string): string => sumarDias(`${mes}-28`, 4).slice(0, 7);

export interface PagosDeEnero {
  impuestos: string | null;
  cuotas: string | null;
}

const DIA_DE_LOS_IMPUESTOS = 14;
const DIA_DE_LAS_CUOTAS = 19;

/** Lo del último mes que vence el siguiente entra solo desde su día; `null` si todavía no toca. */
export function pagosDeEnero({ dia, meses }: PlanDeLaOficina): PagosDeEnero {
  const siguiente = mesSiguiente(meses[meses.length - 1]!.mes);
  const desde = (n: number): string | null => {
    const fecha = habilDesde(siguiente, n);
    return fecha <= dia ? fecha : null;
  };
  return { impuestos: desde(DIA_DE_LOS_IMPUESTOS), cuotas: desde(DIA_DE_LAS_CUOTAS) };
}
