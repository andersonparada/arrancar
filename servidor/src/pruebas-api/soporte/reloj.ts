/**
 * El «ahora» de la aplicación en las pruebas (solo su `Date`; PostgreSQL sigue con su reloj). Una prueba que da por hecho
 * que todo pasa en el mismo ejercicio no puede depender del día en que se corra: en enero, lo de «hace unas semanas» es
 * del año anterior y el sistema lo trata como tal.
 */
import { afterEach, beforeEach, vi } from 'vitest';
import { HOY } from './escenario-de-documentos.js';

/** Un instante de 2026 posterior a las fechas fijas de las pruebas. */
export const CIERRE_DE_2026 = '2026-12-15T18:00:00.000Z';

/** Hace algo con el reloj de la aplicación en ese instante. */
export async function enElInstante<T>(instante: string | undefined, hacer: () => Promise<T>): Promise<T> {
  if (!instante) return hacer();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(instante) });
  try {
    return await hacer();
  } finally {
    vi.useRealTimers();
  }
}

/** Las pruebas del archivo o del bloque (no su `beforeAll`) corren con ese «ahora». */
export function relojDeLaAplicacionEn(instante: string = CIERRE_DE_2026): void {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(instante) }));
  afterEach(() => void vi.useRealTimers());
}

/** Hoy o, si el ejercicio de la fecha ya pasó, su 31 de diciembre. */
export function ultimoDiaDelEjercicioDe(fecha: string): string {
  const fin = `${fecha.slice(0, 4)}-12-31`;
  return fin < HOY ? fin : HOY;
}

/** Hace algo como se habría hecho dentro del ejercicio de la fecha. */
export function dentroDelEjercicioDe<T>(fecha: string, hacer: () => Promise<T>): Promise<T> {
  const dia = ultimoDiaDelEjercicioDe(fecha);
  return enElInstante(dia === HOY ? undefined : `${dia}T18:00:00.000Z`, hacer);
}
