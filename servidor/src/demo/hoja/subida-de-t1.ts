/**
 * Cuánto sube el estimado de T-1 al guardar en vivo el día de la cuadrilla, con las mismas cuentas de Planilla y
 * Cultivos: cada quien su parte del jornal, el séptimo, la bonificación y las cargas. Lo trabajado en asueto o
 * descanso no se estima (en medio asueto, solo lo que pasa de medio día): lo revisa la oficina. La pantalla redondea
 * una sola vez el total de lo pendiente: por eso se resta el estimado de antes al de después, y la subida de un mismo
 * día puede variar en un centavo según lo que ya estuviera pendiente. Puro.
 */
import { estimarManoDeObra } from '../../modulos/cultivos/dominio/mano-de-obra-estimada.js';
import {
  costoEstimadoPorLabor,
  type PendienteDeLaLabor,
} from '../../modulos/planilla/dominio/dias-de-cuadrilla/costo-estimado.js';
import {
  seTrabajoEnDescanso,
  type DescansoDelDia,
} from '../../modulos/planilla/dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import { DIA_ENTERO } from '../../modulos/planilla/dominio/dias-de-cuadrilla/partes-del-dia.js';
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import { FACTORES, JORNAL } from '../finca/datos.js';
import { horasDeRiego } from '../finca/dias.js';
import type { CostoDeT1, EstimadoPendiente } from './finca-cifras.js';
import { quetzales } from './formato.js';

/** La bonificación incentivo de ley, al mes, y los días trabajados que dan un séptimo. */
const BONIFICACION_MENSUAL = 25_000;
const DIVISOR_DEL_SEPTIMO = 6;
const JORNADA_ENTERA = 8;
const DIAS_DE_LA_BONIFICACION = 30;
const SIN_PENDIENTE: EstimadoPendiente = { salarial: 0, bonificacion: 0 };

/** Quienes quedan en T-1: los de labor por día y los de labor por hora. */
export interface PersonasDeT1 {
  porDia: number;
  porHora: number;
}

function descansoDe(dia: string): DescansoDelDia {
  const jornada = jornadaDe(dia, FIESTAS_DE_LA_FINCA);
  if (jornada === null) return 'si';
  return jornada === 'medio_dia' ? 'mas_de_medio_dia' : 'no';
}

/** Las partes del día de quienes sí entran al estimado. */
function estimadas({ porDia, porHora }: PersonasDeT1, dia: string): number[] {
  const porLasHoras = Math.min(DIA_ENTERO, (horasDeRiego(dia) * DIA_ENTERO) / JORNADA_ENTERA);
  const descanso = descansoDe(dia);
  return [...Array<number>(porDia).fill(DIA_ENTERO), ...Array<number>(porHora).fill(porLasHoras)].filter(
    (trabajada) => !seTrabajoEnDescanso(descanso, trabajada),
  );
}

/** Lo que Planilla entrega de una labor pendiente de gente por jornal, afiliada al IGSS. */
function labor(id: string, salarialCentavos: number, partes: number): PendienteDeLaLabor {
  return {
    ...{ laborDelDiaId: id, conSueldo: false, cotiza: true, aparteCentavos: 0, incompletos: 0 },
    ...{ salarialCentavos, partes, pendientes: 1, bonificacionMensualCentavos: BONIFICACION_MENSUAL },
  };
}

/**
 * Lo que ya estaba pendiente, sacado de lo que muestra la pantalla: el salario sin su séptimo y los días trabajados
 * (la bonificación de cada uno con su séptimo), al octavo de día.
 */
function yaPendiente({ salarial, bonificacion }: EstimadoPendiente): PendienteDeLaLabor {
  const conSeptimo = (DIVISOR_DEL_SEPTIMO + 1) / DIVISOR_DEL_SEPTIMO;
  const porDia = (BONIFICACION_MENSUAL / DIAS_DE_LA_BONIFICACION) * conSeptimo;
  const octavo = DIA_ENTERO / JORNADA_ENTERA;
  const partes = Math.round((bonificacion / porDia) * JORNADA_ENTERA) * octavo;
  return labor('antes', Math.round(salarial / conSeptimo), partes);
}

function totalDe(labores: PendienteDeLaLabor[]): number {
  const estimada = estimarManoDeObra(costoEstimadoPorLabor(labores, DIVISOR_DEL_SEPTIMO), {
    factorDePrestaciones: FACTORES.prestaciones,
    factorDeCuotasPatronales: FACTORES.patronales,
  });
  return estimada.totalCentavos ?? 0;
}

/** En centavos. `pendiente` es lo que la pantalla ya estimaba antes de guardar el día. */
export function subidaDeT1(personas: PersonasDeT1, dia: string, pendiente = SIN_PENDIENTE): number {
  const partes = estimadas(personas, dia).reduce((suma, parte) => suma + parte, 0);
  const antes = yaPendiente(pendiente);
  const hoy = labor('hoy', Math.round((partes * JORNAL) / DIA_ENTERO), partes);
  return totalDe([antes, hoy]) - totalDe([antes]);
}

export interface GuardadoDeT1 {
  t1: CostoDeT1;
  personas: PersonasDeT1;
  dia: string;
}

function queSube(subida: number, dia: string): string {
  if (subida === 0) return 'Al guardar hoy no suben: lo trabajado en asueto o descanso lo revisa la oficina';
  const completo = jornadaDe(dia, FIESTAS_DE_LA_FINCA) === 'completa';
  const porque = completo ? '' : ' (solo lo de quien trabajó medio día; lo demás lo revisa la oficina)';
  return `Al guardar el día, el estimado y el total suben ${quetzales(subida)}${porque}`;
}

/** Las cifras de la pestaña de costos de T-1, antes y después de guardar. */
export function lineasDeT1({ t1, personas, dia }: GuardadoDeT1): string[] {
  const subida = subidaDeT1(personas, dia, t1.pendiente);
  const despues = (antes: number | null) => quetzales(antes === null ? null : antes + subida);
  return [
    `«Costo registrado»: ${quetzales(t1.registrado)}`,
    queSube(subida, dia),
    `«Mano de obra estimada, por confirmar», antes de guardarlo ${quetzales(t1.estimado)}; después ${despues(t1.estimado)}`,
    `«Total con lo estimado (provisional)»: Total, antes ${quetzales(t1.total)}; después ${despues(t1.total)}`,
  ];
}
