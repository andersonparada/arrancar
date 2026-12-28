/**
 * Justificar una falta: se anota un permiso o una suspensión en la misma fecha y con los mismos días. La falta que ninguna
 * planilla aprobada tomó, además, se anula; la que ya se pagó queda y lo que falte sale en una complementaria.
 */
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DatosDeNovedad, MotivoDeAusencia, Novedad } from '../../servicios/novedades.api';
import type { Planilla } from '../../servicios/planillas.api';
import { numeroDePlanilla } from '../planillas/edicion-de-planilla';

export type MotivoQueJustifica = Exclude<MotivoDeAusencia, 'injustificada'>;

/** Por nombre. */
export const MOTIVOS_QUE_JUSTIFICAN: { valor: MotivoQueJustifica; texto: string }[] = [
  { valor: 'permiso_con_goce', texto: 'Permiso con goce de sueldo' },
  { valor: 'permiso_sin_goce', texto: 'Permiso sin goce de sueldo' },
  { valor: 'suspension_igss', texto: 'Suspensión del IGSS' },
  { valor: 'suspension_sin_cobertura_igss', texto: 'Suspensión sin cobertura del IGSS' },
];

const llave = ({ trabajadorId, fecha }: Novedad) => `${trabajadorId}|${fecha}`;

/** Las faltas sin justificar vigentes que todavía no tienen un permiso o una suspensión en su fecha; las recientes primero. */
export function faltasPorJustificar(novedades: readonly Novedad[]): Novedad[] {
  const ausencias = novedades.filter((n) => n.estado === 'vigente' && n.clase === 'ausencia');
  const justificadas = new Set(ausencias.filter((n) => n.motivoDeAusencia !== 'injustificada').map(llave));
  return ausencias
    .filter((n) => n.motivoDeAusencia === 'injustificada' && !justificadas.has(llave(n)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Las de cada persona, para ponerlas en su recibo. */
export function faltasPorPersona(novedades: readonly Novedad[]): Record<string, Novedad[]> {
  const porPersona: Record<string, Novedad[]> = {};
  for (const falta of faltasPorJustificar(novedades)) (porPersona[falta.trabajadorId] ??= []).push(falta);
  return porPersona;
}

/** «15/12/2026», con los días si son varios o medio. */
export function fechaConDias({ fecha, cantidad }: Pick<Novedad, 'fecha' | 'cantidad'>): string {
  const dias = Number(cantidad ?? 1);
  if (dias === 1) return formatearFecha(fecha);
  return `${formatearFecha(fecha)} (${formatearCantidad(String(dias))} días)`;
}

export const datosDeLaJustificacion = (falta: Novedad, motivo: MotivoQueJustifica): DatosDeNovedad => ({
  trabajadorId: falta.trabajadorId,
  fecha: falta.fecha,
  clase: 'ausencia',
  motivoDeAusencia: motivo,
  cantidad: falta.cantidad,
});

export interface PlanDeJustificacion {
  /** Qué le pasa a la planilla que tomó la falta: ninguna, se devuelve a borrador o queda y se completa aparte. */
  caso: 'sin_planilla' | 'calculada' | 'cerrada';
  anular: boolean;
  impedimento: 'corregir_en_el_dia' | 'sin_permiso_de_devolver' | null;
}

function casoDe(falta: Novedad, planilla: Planilla | null): PlanDeJustificacion['caso'] {
  if (falta.planillaId === null) return 'sin_planilla';
  // Sin poder leerla se trata como cerrada: no se anula ni se toca nada de la planilla.
  if (planilla === null) return 'cerrada';
  if (planilla.estado === 'calculada') return 'calculada';
  return planilla.estado === 'aprobada' || planilla.estado === 'pagada' ? 'cerrada' : 'sin_planilla';
}

/** Los pasos que hacen falta para justificarla y lo que lo impide. */
export function planDeJustificacion(
  falta: Novedad,
  { planilla, puedeDevolver }: { planilla: Planilla | null; puedeDevolver: boolean },
): PlanDeJustificacion {
  const caso = casoDe(falta, planilla);
  const anular = caso !== 'cerrada';
  const delDia = anular && falta.origen === 'dia_de_cuadrilla';
  const sinPermiso = caso === 'calculada' && !puedeDevolver;
  const impedimento = delDia ? 'corregir_en_el_dia' : sinPermiso ? 'sin_permiso_de_devolver' : null;
  return { caso, anular, impedimento };
}

const nombreDe = (planilla: Planilla | null) =>
  planilla ? `La planilla ${numeroDePlanilla(planilla)}` : 'Una planilla';

/** Lo que va a pasar al justificar, antes de hacerlo. */
export function loQueVaAPasar({ caso }: PlanDeJustificacion, planilla: Planilla | null): string {
  if (caso === 'sin_planilla') {
    return 'La falta se anula y el permiso queda anotado en la misma fecha. Se paga con la planilla de esa fecha.';
  }
  if (caso === 'calculada') {
    return `${nombreDe(planilla)} está calculada: vuelve a borrador, la falta se cambia por el permiso y después hay que calcularla otra vez.`;
  }
  return `${nombreDe(planilla)} ya tomó la falta: el permiso queda anotado en la misma fecha y lo que falte se paga en una planilla complementaria.`;
}

/** Lo que quedó por hacer después de justificarla. */
export function loQueSigue({ caso }: PlanDeJustificacion, planilla: Planilla | null): string {
  if (caso === 'calculada') return `${nombreDe(planilla)} volvió a borrador: calcúlela de nuevo.`;
  if (caso === 'cerrada')
    return `${nombreDe(planilla)} no cambia: la diferencia se paga en una planilla complementaria.`;
  return 'Si la planilla de esa semana ya se había aprobado, cree su complementaria desde su ficha.';
}
