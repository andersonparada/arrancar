import { watch, type Ref } from 'vue';

/**
 * Trae a la vista el botón del grupo y le da el foco; si todavía está apagado (falta guardar la fecha), el foco queda
 * en el grupo, junto al texto que dice qué falta.
 */
export function enfocarElCierre(grupo: HTMLElement): void {
  const boton = grupo.querySelector('button');
  const destino = boton && !boton.disabled ? boton : grupo;
  destino.scrollIntoView?.({ block: 'center' });
  destino.focus({ preventScroll: true });
}

/**
 * Cuando la sección ya está lista, lleva al botón de cerrar la carga inicial, una sola vez. Espera un turno: la ventana
 * modal enfoca su primer campo al abrirse y le quitaría el foco.
 */
export function usarIrAlCierre(grupo: Ref<HTMLElement | null>, listo: () => boolean): void {
  let hecho = false;
  watch(
    [listo, grupo],
    ([estaListo, elemento]) => {
      if (hecho || !estaListo || !elemento) return;
      hecho = true;
      setTimeout(() => enfocarElCierre(elemento));
    },
    { immediate: true, flush: 'post' },
  );
}
