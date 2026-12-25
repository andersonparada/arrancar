import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { diaCorto } from '../dia/textos-del-dia';

/** Quienes trabajaron en descanso o asueto el mismo día con la misma cuadrilla: se atienden juntos. */
export interface GrupoDeRecargo {
  diaId: string;
  cuadrilla: string;
  fecha: string;
  pendientes: PorAtender[];
}

export interface Rechazado {
  nombre: string;
  mensaje: string;
}

export interface ResultadoDelGrupo {
  listas: number;
  rechazados: Rechazado[];
  avisos: string[];
  /** La planilla ya estaba calculada: lo recién atendido todavía no sale en los recibos. */
  recalcular: boolean;
}

/** Medio asueto (CT art. 127): la mañana es día común, así que no se paga entera con recargo y se atiende una por una. */
const esMedioAsueto = (fecha: string) => ['12-24', '12-31'].includes(fecha.slice(5));

/** Solo lo del recargo se junta: las horas sobre el máximo, la labor peligrosa y las extra piden criterio una por una. */
const vaEnGrupo = (p: PorAtender) =>
  !esMedioAsueto(p.fecha) && p.tipo === 'por_revisar' && p.causa === 'descanso_o_asueto' && p.revisionId !== null;

/** Los grupos de dos o más y, aparte, todo lo que se sigue atendiendo una por una. */
export function separarRecargos(porAtender: readonly PorAtender[]): {
  grupos: GrupoDeRecargo[];
  sueltos: PorAtender[];
} {
  const porDia = new Map<string, PorAtender[]>();
  for (const p of porAtender.filter(vaEnGrupo)) porDia.set(p.diaId, [...(porDia.get(p.diaId) ?? []), p]);
  const grupos = [...porDia.values()]
    .filter((pendientes) => pendientes.length > 1)
    .map((pendientes) => {
      const { diaId, cuadrilla, fecha } = pendientes[0]!;
      return { diaId, cuadrilla, fecha, pendientes };
    });
  const agrupados = new Set(grupos.flatMap((g) => g.pendientes));
  return { grupos, sueltos: porAtender.filter((p) => !agrupados.has(p)) };
}

export function tituloDeGrupo({ cuadrilla, fecha, pendientes }: GrupoDeRecargo): string {
  const cuando = diaCorto(fecha);
  return `${cuando.charAt(0).toUpperCase()}${cuando.slice(1)} · ${cuadrilla} · ${pendientes.length} personas trabajaron en descanso o asueto`;
}

export const aCuantas = (personas: number): string => (personas === 1 ? 'a 1 persona' : `a las ${personas} personas`);

/** «Berta · 8 h»: las horas que se le van a pagar con recargo. */
export const nombreConHoras = ({ nombre, horas }: PorAtender): string =>
  horas === null ? nombre : `${nombre} · ${Number(horas)} h`;

/** Cada aviso una sola vez, con los nombres de quienes lo recibieron. */
export const avisosConNombres = (porMensaje: ReadonlyMap<string, readonly string[]>): string[] =>
  [...porMensaje].map(([mensaje, nombres]) => `${nombres.join(', ')}: ${mensaje}`);

/** «Listas 13. Falta 1: Berta, no tiene jornal.» */
export function textoDelResultado({ listas, rechazados }: ResultadoDelGrupo): string {
  const hechas = listas === 1 ? 'Lista 1.' : `Listas ${listas}.`;
  if (!rechazados.length) return hechas;
  const faltan = rechazados.length === 1 ? 'Falta 1' : `Faltan ${rechazados.length}`;
  return `${hechas} ${faltan}:`;
}
