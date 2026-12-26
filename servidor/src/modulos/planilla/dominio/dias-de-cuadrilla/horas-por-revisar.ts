import type { CausaDeRevision } from './datos-del-dia.js';
import { DIA_ENTERO } from './partes-del-dia.js';
import { jornadaDelDia, type PersonaPartida } from './persona-del-dia.js';

/** Algo del día que la oficina debe atender antes de aprobar. */
export interface RevisionDelPlan {
  causa: CausaDeRevision;
  /** Centésimas de las horas que esperan; nulas en el descanso o asueto. */
  horas: number | null;
}

export interface HorasRevisadas {
  /** La persona con las horas extra que sí se pagan ya. */
  pagable: PersonaPartida;
  revisiones: RevisionDelPlan[];
}

const sumar = (lista: readonly number[]) => lista.reduce((a, b) => a + b, 0);

/** Todas las extra esperan si hay una labor peligrosa o una tarea ese día (§6.3). */
function causaDeTodas({ persona, partes }: PersonaPartida): CausaDeRevision | null {
  const peligrosa = persona.renglones.some(
    (r, i) => r.deLaForma.peligrosa && Boolean(persona.horasExtra || partes.extras[i]),
  );
  if (peligrosa) return 'horas_en_labor_peligrosa';
  const conTarea = persona.renglones.some((r, i) => r.forma === 'destajo' && partes.partes[i]! > 0);
  return conTarea ? 'horas_extra_con_tareas' : null;
}

/** Deja en las extra solo lo que cabe, primero las escritas aparte y después las de cada labor, en su orden. */
export function recortadas({ persona, partes }: PersonaPartida, caben: number): PersonaPartida {
  let libres = caben;
  const tomar = (horas: number) => {
    const toma = Math.min(horas, libres);
    libres -= toma;
    return toma;
  };
  const horasExtra = persona.horasExtra === null ? null : tomar(persona.horasExtra) || null;
  const extras = partes.extras.map(tomar);
  return { persona: { ...persona, horasExtra }, partes: { ...partes, extras } };
}

/** Cuántas extra caben antes de pasar de la jornada total máxima, con lo ya anotado en otro lado. */
function queCaben({ persona, partes }: PersonaPartida, maxima: number): number {
  const ordinarias = persona.horasExtra ? jornadaDelDia(persona) : sumar(partes.ordinarias);
  return Math.max(0, maxima - ordinarias - persona.horasExtraYaAnotadas);
}

/** En un día corto con la extra desde el límite semanal, lo que todavía cabe en la semana espera a la oficina. */
function bajoElLimite({ persona, partes }: PersonaPartida, extra: number): number {
  if (persona.libreEnLaSemana === undefined) return 0;
  const deHoy = Math.round((jornadaDelDia(persona) * partes.trabajada) / DIA_ENTERO);
  return Math.max(0, Math.min(extra, persona.libreEnLaSemana - deHoy));
}

const esperan = (causa: CausaDeRevision, horas: number): RevisionDelPlan[] => (horas > 0 ? [{ causa, horas }] : []);

/** No se rechaza lo que se trabajó: se paga lo que ya se puede y lo demás queda por revisar. */
export function revisarHoras(partida: PersonaPartida, jornadaTotalMaxima: number): HorasRevisadas {
  const extra = (partida.persona.horasExtra ?? 0) + sumar(partida.partes.extras);
  if (extra === 0) return { pagable: partida, revisiones: [] };
  const deTodas = causaDeTodas(partida);
  if (deTodas) return { pagable: recortadas(partida, 0), revisiones: esperan(deTodas, extra) };
  const bajo = bajoElLimite(partida, extra);
  const caben = Math.min(extra - bajo, queCaben(partida, jornadaTotalMaxima));
  const revisiones = [
    ...esperan('horas_antes_del_limite', bajo),
    ...esperan('horas_sobre_el_maximo', extra - bajo - caben),
  ];
  return { pagable: caben === extra ? partida : recortadas(partida, caben), revisiones };
}
