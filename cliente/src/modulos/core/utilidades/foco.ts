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

/** Lo que puede recibir el foco con Tab: enlaces, controles, resúmenes y lo que tenga `tabindex="0"`. */
export const SELECTOR_ENFOCABLE =
  'a[href], summary, input:not([type=hidden]), select, textarea, button, [tabindex="0"]';

/** Algo que se puede enfocar de verdad: no está deshabilitado y se ve (no está oculto con `v-show` ni `display:none`). */
export interface ElementoEnfocable {
  matches: (selector: string) => boolean;
  getClientRects: () => { length: number };
}

/** De los candidatos deja solo los que Tab realmente alcanzaría: visibles y sin `disabled`. */
export function soloEnfocables<T extends ElementoEnfocable>(candidatos: T[]): T[] {
  return candidatos.filter(
    (elemento) => !elemento.matches(':disabled, [tabindex="-1"]') && elemento.getClientRects().length > 0,
  );
}

/**
 * Si la ventana debe atrapar Tab. Solo cuando el foco está dentro de ella o en ningún sitio (`body`): si está en un
 * panel teletransportado fuera de la ventana (buscador de un selector), el navegador sigue su camino normal.
 */
export function debeAtraparTab(focoDentro: boolean, focoEnCuerpo: boolean): boolean {
  return focoDentro || focoEnCuerpo;
}
