import type { CausaDeRevision } from './datos-del-dia.js';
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
  revision: RevisionDelPlan | null;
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

/** No se rechaza lo que se trabajó: se paga lo que ya se puede y lo demás queda por revisar. */
export function revisarHoras(partida: PersonaPartida, jornadaTotalMaxima: number): HorasRevisadas {
  const extra = (partida.persona.horasExtra ?? 0) + sumar(partida.partes.extras);
  if (extra === 0) return { pagable: partida, revision: null };
  const deTodas = causaDeTodas(partida);
  const caben = deTodas ? 0 : Math.min(extra, queCaben(partida, jornadaTotalMaxima));
  if (caben === extra) return { pagable: partida, revision: null };
  const revision = { causa: deTodas ?? ('horas_sobre_el_maximo' as const), horas: extra - caben };
  return { pagable: recortadas(partida, caben), revision };
}
