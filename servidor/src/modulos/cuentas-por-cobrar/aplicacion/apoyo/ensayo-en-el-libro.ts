import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';

/** Deshace el ensayo del registro en el libro. */
class EnsayoTerminado extends Error {}

export interface NumeracionDeEnsayo {
  serie: string;
  numero: string;
  autorizacionFel: string;
}

/**
 * Anota en el libro y lo deshace: lo que el libro no admitiría (tope, concepto, mes declarado) se dice antes de pedir la
 * nota al certificador, porque certificada ya no se puede deshacer.
 */
export async function ensayarEnElLibro<T>(
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>,
  registrar: (numeracion: NumeracionDeEnsayo) => Promise<T>,
): Promise<T> {
  const ensayo = crypto.randomUUID();
  const numero = ensayo.replaceAll(/\D/g, '').slice(0, 10) || '1';
  let registrada: T | undefined;
  try {
    await unidadDeTrabajo.aislar(async () => {
      registrada = await registrar({ serie: 'ENSAYO', numero, autorizacionFel: ensayo.toUpperCase() });
      throw new EnsayoTerminado();
    });
  } catch (error) {
    if (!(error instanceof EnsayoTerminado)) throw error;
  }
  return registrada!;
}
