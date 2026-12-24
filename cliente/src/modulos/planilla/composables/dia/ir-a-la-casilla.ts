/** Lo marcado como error en la pantalla: la casilla, o el aviso de un campo que no la tiene (un interruptor). */
export const CASILLA_MALA = '[aria-invalid="true"], [data-error-de-casilla]';

/** Lleva la pantalla y el foco a la primera casilla que el servidor no aceptó, que puede haber quedado fuera de la vista. */
export function irALaPrimeraCasillaMala(raiz: Pick<ParentNode, 'querySelector'> | null): void {
  const casilla = raiz?.querySelector<HTMLElement>(CASILLA_MALA);
  if (!casilla) return;
  casilla.scrollIntoView({ block: 'center' });
  casilla.focus({ preventScroll: true });
}
