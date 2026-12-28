import { esDiaDeDescanso } from '../calculo/calendario-de-calculo.js';
import { sumarDias } from '../periodos-de-planilla.js';

export interface DatosDeLaFechaDePago {
  /** El primer día en que alguien de la planilla sale. */
  primerDia: string;
  /** La fecha ancla del grupo y los días de la semana que se trabajan: de ellos salen los descansos. */
  fechaAncla: string;
  diasDeLaSemana: number;
  /** Los asuetos de la localidad del grupo (de ley, fiesta local y de la empresa) antes de ese día. */
  asuetos: readonly { fecha: string; medioDia: boolean }[];
  hoy: string;
}

/**
 * Las vacaciones se pagan antes de salir (CT art. 134): el último día hábil anterior al primer día, saltando descansos y
 * asuetos completos (el medio asueto sirve). Si ese día ya pasó, hoy.
 */
export function fechaDePagoPropuesta(datos: DatosDeLaFechaDePago): string {
  const { primerDia, fechaAncla, diasDeLaSemana, asuetos, hoy } = datos;
  const noSePaga = (fecha: string): boolean =>
    esDiaDeDescanso(fecha, fechaAncla, diasDeLaSemana) ||
    asuetos.some((asueto) => asueto.fecha === fecha && !asueto.medioDia);
  let fecha = sumarDias(primerDia, -1);
  while (noSePaga(fecha)) fecha = sumarDias(fecha, -1);
  return fecha < hoy ? hoy : fecha;
}
