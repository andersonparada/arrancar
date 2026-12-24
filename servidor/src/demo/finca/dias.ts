/** Lo que se anota cada día en «El día de la cuadrilla»: quién estuvo, en qué labor y en qué siembra. Puro. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import type { Lote } from './datos.js';
import type { PlanDeLaFinca } from './plan.js';
import { cortesDe } from './ventas-plan.js';

/** La labor del tabaco según la fecha de referencia. */
const LABORES_DEL_TABACO: readonly [hasta: string, labor: string][] = [
  ['2026-11-15', 'Trasplante'],
  ['2026-11-29', 'Limpia'],
  ['2026-12-27', 'Calza'],
  ['2027-01-03', 'Capado'],
  ['9999-12-31', 'Deshije'],
];
/** Las cajas de cada uno de los cuatro cortadores. */
export const CAJAS_POR_CORTADOR = [23, 23, 22, 22] as const;
const HORAS_DE_RIEGO = 8;

/** Las horas de riego de un día: el medio día es por la mañana, y quien riega lo hace la mitad. */
export const horasDeRiego = (fecha: string): number =>
  jornadaDe(fecha, FIESTAS_DE_LA_FINCA) === 'medio_dia' ? HORAS_DE_RIEGO / 2 : HORAS_DE_RIEGO;

export interface TarjetaDelDia {
  labor: string;
  lote: Lote;
  /** Posiciones de los jornaleros. */
  personas: number[];
  cantidades?: readonly number[];
  horas?: number;
}

export interface DiaDeCuadrilla {
  fecha: string;
  medioDia: boolean;
  tarjetas: TarjetaDelDia[];
}

const tramo = (desde: number, cuantos: number): number[] => Array.from({ length: cuantos }, (_, i) => desde + i);

function tabaco(plan: PlanDeLaFinca, fecha: string): string {
  return LABORES_DEL_TABACO.find(([hasta]) => fecha <= plan.correr(hasta))![1];
}

/** El día del corte, los cuatro primeros cortan papaya; siempre, el último riega y los demás van al tabaco. */
function tarjetasDe(plan: PlanDeLaFinca, fecha: string, hayCorte: boolean): TarjetaDelDia[] {
  const horas = horasDeRiego(fecha);
  const cortadores = hayCorte ? CAJAS_POR_CORTADOR.length : 0;
  const tarjetas: TarjetaDelDia[] = [
    { labor: tabaco(plan, fecha), lote: 'T-1', personas: tramo(cortadores, 11 - cortadores) },
    { labor: 'Riego', lote: 'T-1', personas: [11], horas },
  ];
  if (!hayCorte) return tarjetas;
  const corte = { labor: 'Corte de papaya', lote: 'P-1' as const, personas: tramo(0, cortadores) };
  return [...tarjetas, { ...corte, cantidades: CAJAS_POR_CORTADOR }];
}

/** Desde el origen hasta ayer, sin domingos, asuetos ni la fiesta; el 24 y el 31 de diciembre, medio día. */
export function diasDeCuadrilla(plan: PlanDeLaFinca): DiaDeCuadrilla[] {
  const cortes = new Set(cortesDe(plan).map(({ fecha }) => fecha));
  const dias: DiaDeCuadrilla[] = [];
  for (let fecha = plan.calendario.origenDesde; fecha < plan.dia; fecha = sumarDias(fecha, 1)) {
    const jornada = jornadaDe(fecha, FIESTAS_DE_LA_FINCA);
    if (!jornada) continue;
    const tarjetas = tarjetasDe(plan, fecha, cortes.has(fecha));
    dias.push({ fecha, medioDia: jornada === 'medio_dia', tarjetas });
  }
  return dias;
}
