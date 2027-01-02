import { ErrorApi } from '../servicios/cliente-http';

/** Cuántos códigos se prueban antes de dejar que la persona escriba uno. */
const MAXIMO_DE_INTENTOS = 50;

const enMayusculas = (usados: readonly string[]): Set<string> => new Set(usados.map((codigo) => codigo.toUpperCase()));

/** `L-01`, `L-02`…: el que sigue al número más alto que ya esté en uso con ese prefijo. */
export function codigoNumerado(prefijo: string, usados: readonly string[]): string {
  const numeros = [...enMayusculas(usados)]
    .filter((codigo) => codigo.startsWith(prefijo))
    .map((codigo) => Number(codigo.slice(prefijo.length)))
    .filter(Number.isInteger);
  return `${prefijo}${String(Math.max(0, ...numeros) + 1).padStart(2, '0')}`;
}

/** `base`, `base-2`, `base-3`…: el primero que no esté en uso; vacío si no hay base. */
export function codigoLibre(base: string, usados: readonly string[]): string {
  if (!base) return '';
  const ocupados = enMayusculas(usados);
  let codigo = base;
  for (let numero = 2; ocupados.has(codigo); numero++) codigo = `${base}-${numero}`;
  return codigo;
}

const esCodigoRepetido = (error: unknown): boolean =>
  error instanceof ErrorApi && error.estado === 409 && error.campoDelConflicto === 'codigo';

export interface CodigoPorGuardar {
  /** El que está escrito al guardar. */
  escrito: string;
  /** El que la aplicación propuso; si la persona lo cambió, no se toca. */
  propuesto: string;
  /** La propuesta siguiente, sabiendo cuáles ya rechazó el servidor. */
  proponer: (rechazados: readonly string[]) => string;
}

/**
 * Guarda con el código escrito. Si era el propuesto y alguien lo tomó primero (otra persona guardando a la vez, o un
 * registro que el operador no ve), se prueba con el siguiente: nunca queda repetido, porque lo impide el servidor.
 * @throws El error del servidor si el código lo escribió la persona, si es otro error o si se agotan los intentos.
 */
export async function guardarConCodigoLibre<T>(
  { escrito, propuesto, proponer }: CodigoPorGuardar,
  guardar: (codigo: string) => Promise<T>,
): Promise<T> {
  const rechazados: string[] = [];
  let codigo = escrito;
  for (;;) {
    try {
      return await guardar(codigo);
    } catch (error) {
      const propio = escrito.trim().toUpperCase() !== propuesto.toUpperCase();
      if (propio || !esCodigoRepetido(error) || rechazados.length >= MAXIMO_DE_INTENTOS) throw error;
      rechazados.push(codigo);
      codigo = proponer(rechazados);
    }
  }
}

/** Lo que se avisa cuando el registro quedó con otro código que el que se veía. */
export const avisoDeCodigoCambiado = (escrito: string, guardado: string): string | null => {
  const antes = escrito.trim().toUpperCase();
  return antes && antes !== guardado.toUpperCase()
    ? `Quedó con el código ${guardado}: el ${antes} ya estaba en uso.`
    : null;
};
