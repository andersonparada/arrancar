import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { DiaComunNoSeResuelveAsi } from '../../../dominio/dias-comunes-en-descanso.js';

export interface PersonaSinResolver {
  trabajadorId: string;
  nombre: string;
  motivo: string;
}

export interface ResultadoDelArreglo {
  resueltas: number;
  /** Solo si alguien quedó como estaba. */
  sinResolver?: PersonaSinResolver[];
}

interface Persona {
  trabajadorId: string;
  nombre: string;
}

interface Fallo extends PersonaSinResolver {
  error: ErrorEsperado;
}

/**
 * Arregla a cada persona en su propio punto de guardado: lo que no se puede con una se deshace solo para ella (QA-17).
 * Un fallo que no es de las reglas deshace todo.
 */
export async function cadaUna<P, T extends Persona>(
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>,
  elegidas: readonly [P, T][],
  arreglar: (pedido: P, persona: T) => Promise<void>,
): Promise<ResultadoDelArreglo> {
  const fallos: Fallo[] = [];
  for (const [pedido, persona] of elegidas) {
    try {
      await unidadDeTrabajo.aislar(() => arreglar(pedido, persona));
    } catch (error) {
      if (!(error instanceof ErrorEsperado)) throw error;
      const { trabajadorId, nombre } = persona;
      fallos.push({ trabajadorId, nombre, motivo: error.message, error });
    }
  }
  const resueltas = elegidas.length - fallos.length;
  if (resueltas === 0) throw porQueNinguna(fallos);
  if (fallos.length === 0) return { resueltas };
  return { resueltas, sinResolver: fallos.map(({ error: _, ...fallo }) => fallo) };
}

/** Con una sola persona y su nombre ya dicho, su propio error; si no, todas con su motivo. */
function porQueNinguna(fallos: Fallo[]): ErrorEsperado {
  const [primero] = fallos;
  if (fallos.length === 1 && primero!.motivo.includes(primero!.nombre)) return primero!.error;
  return new DiaComunNoSeResuelveAsi(fallos.map(({ nombre, motivo }) => `${nombre}: ${motivo}`).join(' '));
}
