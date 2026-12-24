import { onScopeDispose } from 'vue';

/**
 * Mientras `hayAlgoSinGuardar` sea cierto, el navegador pregunta antes de recargar o cerrar la página. No guarda nada
 * en el equipo: Arrancar no conserva datos sin conexión.
 */
export function usarAvisoAlSalir(hayAlgoSinGuardar: () => boolean, ventana: EventTarget = window): void {
  const preguntar = (evento: Event): void => {
    if (hayAlgoSinGuardar()) evento.preventDefault();
  };
  ventana.addEventListener('beforeunload', preguntar);
  onScopeDispose(() => ventana.removeEventListener('beforeunload', preguntar));
}
