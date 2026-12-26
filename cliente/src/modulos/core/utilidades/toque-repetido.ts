/** Lo que dura un doble toque: el segundo cae donde acaba de aparecer otra cosa. */
export const MARGEN_DE_TOQUE_REPETIDO_MS = 500;

/** ¿Este toque es la cola del que abrió la confirmación? Entonces no cuenta como respuesta. */
export const esToqueRepetido = (abiertaEn: number, ahora: number): boolean =>
  ahora - abiertaEn < MARGEN_DE_TOQUE_REPETIDO_MS;
