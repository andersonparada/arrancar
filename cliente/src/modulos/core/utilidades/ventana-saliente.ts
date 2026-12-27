const SALIENDO = 'data-saliendo';

/**
 * Marca una ventana que se está cerrando: sigue en la página mientras dura su transición de salida, pero ya no cuenta
 * como la ventana de encima.
 */
export function marcarSaliendo(elemento: Element): void {
  elemento.setAttribute(SALIENDO, '');
}

/** Si el elemento es, o está dentro de, una ventana que se está cerrando. */
export function estaSaliendo(elemento: Element): boolean {
  return elemento.closest(`[${SALIENDO}]`) !== null;
}
