import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { estiloDelPanel, type EstiloFlotante } from '../utilidades/panel-flotante';

/**
 * La posición en pantalla de un panel flotante anclado a un campo (debajo, o arriba si no cabe), calculada con
 * `position: fixed` para que se vea por encima de todo aunque el campo esté dentro
 * de un contenedor que recorta su contenido (p. ej. `VentanaModal`).
 */
export function usarPosicionFlotante(ancla: Ref<HTMLElement | null>, visible: Ref<boolean>) {
  const estilo = ref<EstiloFlotante | null>(null);

  function actualizar(): void {
    if (ancla.value) estilo.value = estiloDelPanel(ancla.value.getBoundingClientRect(), window.innerHeight);
  }

  function alDesplazarOCambiarTamano(): void {
    if (visible.value) actualizar();
  }

  watch(visible, (esVisible) => {
    if (esVisible) actualizar();
  });

  window.addEventListener('scroll', alDesplazarOCambiarTamano, true);
  window.addEventListener('resize', alDesplazarOCambiarTamano);
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', alDesplazarOCambiarTamano, true);
    window.removeEventListener('resize', alDesplazarOCambiarTamano);
  });

  return { estilo };
}
