/**
 * Cuánto sube el estimado de T-1 al guardar en vivo el día de la cuadrilla, con las mismas cuentas de Planilla y
 * Cultivos: cada quien su parte del jornal, el séptimo, la bonificación y las cargas. Lo trabajado en asueto o
 * descanso no se estima (en medio asueto, solo lo que pasa de medio día): lo revisa la oficina. Puro.
 */
import { estimarManoDeObra } from '../../modulos/cultivos/dominio/mano-de-obra-estimada.js';
import { costoEstimadoPorLabor } from '../../modulos/planilla/dominio/dias-de-cuadrilla/costo-estimado.js';
import {
  seTrabajoEnDescanso,
  type DescansoDelDia,
} from '../../modulos/planilla/dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import { DIA_ENTERO } from '../../modulos/planilla/dominio/dias-de-cuadrilla/partes-del-dia.js';
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import { FACTORES, JORNAL } from '../finca/datos.js';
import { horasDeRiego } from '../finca/dias.js';
import type { CostoDeT1 } from './finca-cifras.js';
import { quetzales } from './formato.js';

/** La bonificación incentivo de ley, al mes, y los días trabajados que dan un séptimo. */
const BONIFICACION_MENSUAL = 25_000;
const DIVISOR_DEL_SEPTIMO = 6;
const JORNADA_ENTERA = 8;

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

/** En centavos. */
export function subidaDeT1(personas: PersonasDeT1, dia: string): number {
  const entran = estimadas(personas, dia);
  const partes = entran.reduce((suma, parte) => suma + parte, 0);
  const delDia = {
    ...{ laborDelDiaId: 'hoy', conSueldo: false, cotiza: true, aparteCentavos: 0, incompletos: 0 },
    ...{ salarialCentavos: Math.round((partes * JORNAL) / DIA_ENTERO), partes, pendientes: entran.length },
    bonificacionMensualCentavos: BONIFICACION_MENSUAL,
  };
  const estimada = estimarManoDeObra(costoEstimadoPorLabor([delDia], DIVISOR_DEL_SEPTIMO), {
    factorDePrestaciones: FACTORES.prestaciones,
    factorDeCuotasPatronales: FACTORES.patronales,
  });
  return estimada.totalCentavos ?? 0;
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
  const subida = personas.porDia + personas.porHora === 0 ? 0 : subidaDeT1(personas, dia);
  const despues = (antes: number | null) => quetzales(antes === null ? null : antes + subida);
  return [
    `«Costo registrado»: ${quetzales(t1.registrado)}`,
    queSube(subida, dia),
    `«Mano de obra estimada, por confirmar», antes de guardarlo ${quetzales(t1.estimado)}; después ${despues(t1.estimado)}`,
    `«Total con lo estimado (provisional)»: Total, antes ${quetzales(t1.total)}; después ${despues(t1.total)}`,
  ];
}
