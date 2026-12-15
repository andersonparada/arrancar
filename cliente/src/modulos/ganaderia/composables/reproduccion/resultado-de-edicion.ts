/** Lo que sale de revisar una ventana antes de enviarla: los datos listos, o los errores por campo. */
export type ResultadoDeEdicion<D> = { datos: D } | { errores: Record<string, string> };

export const conErrores = (errores: Record<string, string>): { errores: Record<string, string> } => ({ errores });

/** Revisa que la fecha esté escrita y no sea futura; devuelve el error del campo o `null`. */
export function errorDeFecha(fecha: string, hoy: string): string | null {
  if (!fecha) return 'Escriba la fecha.';
  if (fecha > hoy) return 'La fecha no puede ser futura: escriba la de hoy o una anterior.';
  return null;
}

/** Un entero de días escrito en un campo; `null` si está vacío y `NaN` si no es un entero de cero en adelante. */
export function enteroEscrito(texto: string): number | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  const valor = Number(limpio);
  return Number.isInteger(valor) && valor >= 0 ? valor : Number.NaN;
}
