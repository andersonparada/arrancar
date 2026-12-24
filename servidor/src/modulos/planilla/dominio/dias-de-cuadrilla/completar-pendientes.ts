import type { TipoDePago } from '../datos-de-puesto.js';
import type { CausaDelDiaIncompleto } from './datos-del-dia.js';
import { novedadesDeLosRenglones, type ConceptosDelDia, type NovedadesDeLaPersona } from './novedades-de-la-persona.js';
import { separarHoras, type PartesDeLaPersona } from './partes-del-dia.js';
import type { PersonaDelDia, RenglonDeLaPersona } from './persona-del-dia.js';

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
  /** Centésimas de las horas extra que están o estuvieron por revisar. */
  horasQueEsperan: number;
  renglones: RenglonGuardado[];
}

/** Las horas de cada labor, sin las extra que esperan revisión (se recortan desde el final). */
function partesDe({ renglones, jornada, trabajada, horasQueEsperan }: PersonaGuardada): PartesDeLaPersona {
  const { ordinarias, extras } = separarHoras(renglones, jornada);
  let libres = Math.max(0, extras.reduce((a, b) => a + b, 0) - horasQueEsperan);
  const pagables = extras.map((extra) => {
    const toma = Math.min(extra, libres);
    libres -= toma;
    return toma;
  });
  return { trabajada, partes: renglones.map(({ parte }) => parte), ordinarias, extras: pagables };
}

/** Las novedades que ahora sí pueden nacer de las labores de `cuales` (posiciones en `renglones`). */
export function completarPendientes(
  guardada: PersonaGuardada,
  conceptos: ConceptosDelDia,
  cuales: ReadonlySet<number>,
): NovedadesDeLaPersona {
  const partes = partesDe(guardada);
  const persona = {
    ...guardada,
    situacion: 'presente',
    medioDia: false,
    horas: null,
    horasExtra: null,
    renglones: guardada.renglones.map((renglon, i) => ({
      ...renglon,
      tarjeta: i,
      horasExtraDeLaLabor: partes.extras[i]!,
    })),
  } as unknown as PersonaDelDia;
  return novedadesDeLosRenglones({ persona, partes }, conceptos, cuales);
}
