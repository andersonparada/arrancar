/**
 * Dónde debe caer el foco al pulsar Tab dentro de una ventana. `indice` es la posición del elemento enfocado entre
 * los enfocables (`-1` si el foco está fuera de ellos, p. ej. en el título). Devuelve la posición a enfocar, o
 * `null` si el navegador puede seguir su camino normal (el foco no se sale de la ventana).
 */
export function destinoDeTab(total: number, indice: number, atras: boolean): number | null {
  if (total === 0) return null;
  if (indice < 0) return atras ? total - 1 : 0;
  if (atras && indice === 0) return total - 1;
  if (!atras && indice === total - 1) return 0;
  return null;
}
