import type { TipoDePago } from '../datos-de-puesto.js';
import type { CausaDelDiaIncompleto } from './datos-del-dia.js';
import { novedadesDeLosRenglones, type ConceptosDelDia, type NovedadesDeLaPersona } from './novedades-de-la-persona.js';
import { recortadas } from './horas-por-revisar.js';
import { separarHoras } from './partes-del-dia.js';
import { jornadaDelDia, type PersonaDelDia, type PersonaPartida, type RenglonDeLaPersona } from './persona-del-dia.js';

export type RenglonGuardado = Omit<RenglonDeLaPersona, 'tarjeta' | 'parte' | 'horasExtraDeLaLabor'> & {
  /** La guardada, en diezmilésimas. */
  parte: number;
};

/** Una persona de un día ya guardado, con sus labores en el orden de las tarjetas. */
export interface PersonaGuardada {
  trabajadorId: string;
  causa: CausaDelDiaIncompleto | null;
  /** Diezmilésimas de día. */
  trabajada: number;
  tipoDePago: TipoDePago;
  /** Centésimas de hora de su jornada. */
  jornada: number;
  horasCortas?: number | null;
  porHoraSoloMinimo?: boolean;
  /** Centésimas de las horas extra que están o estuvieron por revisar. */
  horasQueEsperan: number;
  /** Con qué concepto se paga su jornal. */
  conceptoDelJornal: string;
  renglones: RenglonGuardado[];
}

/**
 * La persona y sus partes como salen de lo guardado, y las mismas sin las horas extra que esperan revisión, que se
 * recortan desde el final (§6.3).
 */
export function partirLoGuardado(guardada: PersonaGuardada & { horasExtra?: number | null }) {
  const { renglones, trabajada, horasQueEsperan, horasExtra = null } = guardada;
  const { ordinarias, extras } = separarHoras(renglones, jornadaDelDia(guardada));
  const persona = {
    ...guardada,
    situacion: 'presente',
    medioDia: false,
    horas: null,
    horasExtra,
    renglones: renglones.map((renglon, i) => ({ ...renglon, tarjeta: i, horasExtraDeLaLabor: extras[i]! })),
  } as unknown as PersonaDelDia;
  const partes = { trabajada, partes: renglones.map(({ parte }) => parte), ordinarias, extras };
  const deExtra = (horasExtra ?? 0) + extras.reduce((a, b) => a + b, 0);
  const partida: PersonaPartida = { persona, partes };
  return { partida, pagable: recortadas(partida, Math.max(0, deExtra - horasQueEsperan)) };
}

/** Las novedades que ahora sí pueden nacer de las labores de `cuales` (posiciones en `renglones`). */
export function completarPendientes(
  guardada: PersonaGuardada,
  conceptos: ConceptosDelDia,
  cuales: ReadonlySet<number>,
): NovedadesDeLaPersona {
  const { persona, partes } = partirLoGuardado(guardada).pagable;
  const renglones = persona.renglones.map((r, i) => ({ ...r, horasExtraDeLaLabor: partes.extras[i]! }));
  return novedadesDeLosRenglones({ persona: { ...persona, renglones }, partes }, conceptos, cuales);
}
