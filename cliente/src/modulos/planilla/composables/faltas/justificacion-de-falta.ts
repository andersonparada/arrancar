/**
 * Justificar una falta: se anota un permiso o una suspensión en la misma fecha y con los mismos días. Lo hace el servidor
 * de una sola vez y decide según la planilla; aquí solo se dice de antemano lo que va a pasar.
 */
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { JustificacionHecha, MotivoQueJustifica, Novedad } from '../../servicios/novedades.api';
import type { Planilla } from '../../servicios/planillas.api';
import { numeroDePlanilla } from '../planillas/edicion-de-planilla';

export type { MotivoQueJustifica };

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

export interface PlanDeJustificacion {
  /**
   * Qué le pasa a la planilla que tomó la falta: ninguna, se devuelve a borrador, queda y se completa aparte, o no se
   * pudo leer y lo decide el servidor.
   */
  caso: JustificacionHecha['caso'] | 'sin_leer';
  impedimento: 'corregir_en_el_dia' | 'sin_permiso_de_devolver' | null;
}

function casoDe(falta: Novedad, planilla: Planilla | null): PlanDeJustificacion['caso'] {
  if (falta.planillaId === null) return 'sin_planilla';
  if (planilla === null) return 'sin_leer';
  if (planilla.estado === 'calculada') return 'calculada';
  return planilla.estado === 'aprobada' || planilla.estado === 'pagada' ? 'cerrada' : 'sin_planilla';
}

/** Lo que se ve que va a pasar y lo que lo impide. */
export function planDeJustificacion(
  falta: Novedad,
  { planilla, puedeDevolver }: { planilla: Planilla | null; puedeDevolver: boolean },
): PlanDeJustificacion {
  const caso = casoDe(falta, planilla);
  const delDia = (caso === 'sin_planilla' || caso === 'calculada') && falta.origen === 'dia_de_cuadrilla';
  const sinPermiso = caso === 'calculada' && !puedeDevolver;
  const impedimento = delDia ? 'corregir_en_el_dia' : sinPermiso ? 'sin_permiso_de_devolver' : null;
  return { caso, impedimento };
}

type PlanillaNombrada = JustificacionHecha['planilla'];

const nombreDe = (planilla: PlanillaNombrada) =>
  planilla ? `La planilla ${numeroDePlanilla(planilla)}` : 'Una planilla';

/** Lo que va a pasar al justificar, antes de hacerlo. */
export function loQueVaAPasar({ caso }: PlanDeJustificacion, planilla: PlanillaNombrada): string {
  if (caso === 'sin_planilla') {
    return 'La falta se anula y el permiso queda anotado en la misma fecha. Se paga con la planilla de esa fecha.';
  }
  if (caso === 'calculada') {
    return `${nombreDe(planilla)} está calculada: vuelve a borrador, la falta se cambia por el permiso y después hay que calcularla otra vez.`;
  }
  if (caso === 'sin_leer') {
    return 'Una planilla ya tomó la falta y aquí no se puede ver cuál. Si ya está aprobada, el permiso se paga en una complementaria; si solo está calculada, lo tiene que justificar quien la calcula.';
  }
  return `${nombreDe(planilla)} ya tomó la falta: el permiso queda anotado en la misma fecha y lo que falte se paga en una planilla complementaria.`;
}

/** Lo que quedó por hacer después de justificarla. */
export function loQueSigue({ caso, planilla }: JustificacionHecha): string {
  if (caso === 'calculada') return `${nombreDe(planilla)} volvió a borrador: calcúlela de nuevo.`;
  if (caso === 'cerrada')
    return `${nombreDe(planilla)} no cambia: la diferencia se paga en una planilla complementaria.`;
  return 'Si la planilla de esa semana ya se había aprobado, cree su complementaria desde su ficha.';
}
