/** Los caracteres de control y los que cambian la dirección del texto (U+202A–202E, U+2066–2069). */
const INVISIBLES = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu;

/** Un nombre que llegó de fuera, listo para mostrarse como texto: sin invisibles, recortado; nulo si queda vacío. */
export function textoPlano(valor: string | null, maximo: number): string | null {
  const limpio = (valor ?? '').replace(INVISIBLES, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(limpio).slice(0, maximo).join('').trim() || null;
}
