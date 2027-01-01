/** Las cuatro semanas de la carnicería: qué día llega cada canal, se vende, se deposita y se cuenta. Puro. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { jornadaDe, type CalendarioDeLaDemo } from '../calendario.js';
import { primerDiaDelMesAnterior } from '../queseria/plan.js';
import { FIESTAS_DE_LA_CARNICERIA } from './datos.js';

const SEMANAS = 4;

export interface SemanaDeLaCarniceria {
  /** El primer día en que se abre: llegan la canal y los insumos, se paga y se cobra. */
  primero: string;
  medio: string;
  ultimo: string;
}

export interface PlanDeLaCarniceria {
  /** El día en que se enseña: trae la canal de res comprada y sin despiezar. */
  dia: string;
  fechaDeInicio: string;
  fechaDeApertura: string;
  semanas: SemanaDeLaCarniceria[];
}

/** La semana número `i`, contada en bloques de siete días que terminan el día anterior al de enseñar. */
function semana(dia: string, i: number): SemanaDeLaCarniceria {
  const desde = sumarDias(dia, 7 * (i - SEMANAS));
  const abiertos = Array.from({ length: 7 }, (_, n) => sumarDias(desde, n)).filter(
    (fecha) => jornadaDe(fecha, FIESTAS_DE_LA_CARNICERIA) !== null,
  );
  return { primero: abiertos[0]!, medio: abiertos[Math.floor(abiertos.length / 2)]!, ultimo: abiertos.at(-1)! };
}

export function planDeLaCarniceria({ dia }: Pick<CalendarioDeLaDemo, 'dia'>): PlanDeLaCarniceria {
  const fechaDeInicio = primerDiaDelMesAnterior(dia);
  return {
    dia,
    fechaDeInicio,
    fechaDeApertura: sumarDias(fechaDeInicio, -1),
    semanas: Array.from({ length: SEMANAS }, (_, i) => semana(dia, i)),
  };
}
