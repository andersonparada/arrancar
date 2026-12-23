import { inicioDeLaSemana } from '../calculo/calendario-de-calculo.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { MEDIO } from './partes-del-dia.js';

export type DescansoDelDia = 'no' | 'si' | 'mas_de_medio_dia';

/** Con seis días trabajados en la semana, el siguiente es de descanso. */
const DIAS_ANTES_DEL_DESCANSO = 6;

export interface SemanaDeLaPersona {
  fecha: string;
  /** La fecha ancla de su grupo de pago: de ella sale dónde empieza su semana de trabajo. */
  fechaAncla: string;
  /** Sus asuetos (de ley, de su localidad y de la empresa). */
  asuetos: readonly { fecha: string; medioDia: boolean }[];
  /** Los días que ya lleva trabajados esa semana, antes de la fecha. */
  diasTrabajados: number;
}

/**
 * Si el trabajo de la fecha se paga con recargo (PL-DIA §6.7): su asueto, el último día de su semana de trabajo o el que
 * sigue a seis trabajados. Mientras el abogado no diga cuál es el descanso cuando rota, vale cualquiera de los dos.
 */
export function descansoDelDia({ fecha, fechaAncla, asuetos, diasTrabajados }: SemanaDeLaPersona): DescansoDelDia {
  const ultimoDeLaSemana = sumarDias(inicioDeLaSemana(fecha, fechaAncla), 6);
  if (fecha === ultimoDeLaSemana || diasTrabajados >= DIAS_ANTES_DEL_DESCANSO) return 'si';
  const delDia = asuetos.filter((asueto) => asueto.fecha === fecha);
  if (delDia.some(({ medioDia }) => !medioDia)) return 'si';
  return delDia.length > 0 ? 'mas_de_medio_dia' : 'no';
}

export const seTrabajoEnDescanso = (descanso: DescansoDelDia, trabajada: number): boolean =>
  descanso === 'si' || (descanso === 'mas_de_medio_dia' && trabajada > MEDIO);
