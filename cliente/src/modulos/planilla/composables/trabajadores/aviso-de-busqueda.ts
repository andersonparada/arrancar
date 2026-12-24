export const MINIMO_DE_LETRAS = 2;

/** Lo que se dice al pie de la lista cuando lo escrito no encontró a nadie; `null` si no hay nada que decir. */
export function avisoDeBusqueda(texto: string, encontrados: number): string | null {
  if (encontrados > 0 || texto.length === 0) return null;
  if (texto.length < MINIMO_DE_LETRAS) return `Escriba al menos ${MINIMO_DE_LETRAS} letras.`;
  return `No hay resultados para «${texto}». Revise cómo se escribe o regístrelo primero en Terceros.`;
}
