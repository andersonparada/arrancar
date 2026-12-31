import { watch, type Ref } from 'vue';

/**
 * Lleva a la vista lo que respondió el servidor, que queda al final del formulario. Solo cuando hay algo que mostrar:
 * al limpiarse (la persona ya está corrigiendo un dato más arriba) la ventana no se mueve.
 */
export function usarRespuestaALaVista(
  respuesta: Readonly<Ref<Pick<Element, 'scrollIntoView'> | null>>,
  contenido: () => readonly unknown[],
): void {
  watch(
    contenido,
    (partes) => {
      if (partes.some(Boolean)) respuesta.value?.scrollIntoView?.({ block: 'nearest' });
    },
    { flush: 'post' },
  );
}
