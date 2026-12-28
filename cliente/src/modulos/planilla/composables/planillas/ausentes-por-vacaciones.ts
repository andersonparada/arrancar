import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { Planilla, Recibo } from '../../servicios/planillas.api';
import { ultimoDiaDelGoce } from '../vacaciones/goces-de-la-persona';

/** Un goce dura mucho menos: hasta aquí atrás puede haber empezado uno que llega al período. */
const DIAS_HACIA_ATRAS = 100;

/** Lo que se le pide al servidor para encontrar los goces que tocan el período. */
export function filtroDeGoces({ grupoDePagoId, desde, hasta }: Planilla) {
  const antes = new Date(`${desde}T00:00:00Z`);
  antes.setUTCDate(antes.getUTCDate() - DIAS_HACIA_ATRAS);
  return { grupoDePagoId, desde: antes.toISOString().slice(0, 10), hasta };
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
