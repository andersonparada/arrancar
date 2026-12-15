import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { cantidadDeLeche, mostrarLeche, nombreDeUnidad, unidadDeLecheValida } from './unidad-de-leche';

/**
 * La unidad en que la empresa quiere ver y escribir la leche (litros o botellas). Se guarda en litros: `mostrar`
 * convierte un dato guardado y `cantidad` da formato a lo que ya está en la unidad de la pantalla.
 */
export function usarUnidadDeLeche() {
  const sesion = usarSesion();
  const unidad = computed(() =>
    unidadDeLecheValida(
      sesion.config('ganaderia.unidades.leche_para_mostrar', 'litro'),
      sesion.config('ganaderia.unidades.litros_por_botella', 0.75),
    ),
  );
  return {
    unidad,
    /** «litros» o «botellas», para las etiquetas. */
    nombre: computed(() => nombreDeUnidad(unidad.value)),
    mostrar: (litros: string | number) => mostrarLeche(litros, unidad.value),
    cantidad: (valor: number) => cantidadDeLeche(valor, unidad.value),
  };
}
