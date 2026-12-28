import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { Planilla, Recibo } from '../../servicios/planillas.api';
import { ultimoDiaDelGoce } from '../vacaciones/goces-de-la-persona';

/**
 * Lo que se le pide al servidor: solo los goces que tocan el período, empiecen cuando empiecen. Aprobada la planilla,
 * solo los que ya estaban registrados al calcularla: a los posteriores les pagó los días completos.
 */
export function filtroDeGoces({ grupoDePagoId, desde, hasta, estado, calculadaEn }: Planilla) {
  const filtro = { grupoDePagoId, motivo: 'vacaciones' as const, terminaDesde: desde, hasta };
  const cerrada = estado === 'aprobada' || estado === 'pagada';
  return cerrada && calculadaEn ? { ...filtro, registradasHasta: calculadaEn } : filtro;
}

export interface PersonaDeVacaciones {
  trabajadorId: string;
  /** «del 04/01/2027 al 20/01/2027». */
  fechas: string;
}

export interface VacacionesDelPeriodo {
  /** Sin calcular todavía: todos los que estarán de vacaciones. */
  estaran: PersonaDeVacaciones[];
  noAparecen: PersonaDeVacaciones[];
  conMenosDias: PersonaDeVacaciones[];
}

/** Los goces que le quitan días a la planilla del período: «con su sueldo» se paga completo y no cuenta. */
function goceQueBaja(novedad: Novedad, { desde, hasta }: Planilla): { id: string; fechas: string } | null {
  const { motivoDeAusencia, estado, pagoDeVacaciones, fecha, cantidad, trabajadorId } = novedad;
  if (motivoDeAusencia !== 'vacaciones' || estado !== 'vigente' || pagoDeVacaciones === 'con_su_sueldo') return null;
  const ultimo = ultimoDiaDelGoce(fecha, Number(cantidad ?? 1));
  if (fecha > hasta || ultimo < desde) return null;
  return { id: trabajadorId, fechas: `del ${formatearFecha(fecha)} al ${formatearFecha(ultimo)}` };
}

function porPersona(planilla: Planilla, novedades: Novedad[]): PersonaDeVacaciones[] {
  const personas = new Map<string, string[]>();
  for (const novedad of [...novedades].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const goce = goceQueBaja(novedad, planilla);
    if (goce) personas.set(goce.id, [...(personas.get(goce.id) ?? []), goce.fechas]);
  }
  return [...personas].map(([trabajadorId, fechas]) => ({ trabajadorId, fechas: fechas.join(' y ') }));
}

/** Quiénes no salen en la planilla, o salen con menos días, por estar de vacaciones. */
export function vacacionesDelPeriodo(
  planilla: Planilla,
  novedades: Novedad[],
  recibos: Recibo[],
): VacacionesDelPeriodo {
  const personas = porPersona(planilla, novedades);
  if (planilla.estado === 'borrador') return { estaran: personas, noAparecen: [], conMenosDias: [] };
  const conRecibo = new Set(recibos.map(({ trabajadorId }) => trabajadorId));
  return {
    estaran: [],
    noAparecen: personas.filter(({ trabajadorId }) => !conRecibo.has(trabajadorId)),
    conMenosDias: personas.filter(({ trabajadorId }) => conRecibo.has(trabajadorId)),
  };
}
