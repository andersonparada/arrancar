import { ref, watch, type Ref } from 'vue';
import { apiDevolucionesDeVenta, type DevolucionDeVenta } from '../../servicios/devoluciones-de-venta.api';
import type { Venta } from '../../servicios/ventas.api';

/** Las devoluciones ya hechas de la venta abierta; si no se pueden leer, se dice y la ficha sigue sirviendo. */
export function usarDevolucionesDeLaVenta(venta: Ref<Venta | null>) {
  const devoluciones = ref<DevolucionDeVenta[]>([]);
  const fallo = ref('');
  watch(
    // También lo devuelto: la nota certificada registra la devolución con la ficha abierta.
    [() => venta.value?.id, () => venta.value?.devuelto],
    async ([ventaId]) => {
      devoluciones.value = [];
      fallo.value = '';
      if (!ventaId) return;
      try {
        devoluciones.value = await apiDevolucionesDeVenta.deLaVenta(ventaId);
      } catch {
        fallo.value = 'No se pudieron leer las devoluciones de esta venta.';
      }
    },
    { immediate: true },
  );
  return { devoluciones, fallo };
}
