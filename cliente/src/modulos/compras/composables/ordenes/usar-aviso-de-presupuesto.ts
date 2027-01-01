import { ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiOrdenes, type Orden } from '../../servicios/ordenes.api';

/** Lo que Presupuestos tiene que decir de la orden. Solo avisa: si no se puede preguntar, la orden sigue igual. */
export function usarAvisoDePresupuesto(orden: { value: Orden | null }) {
  const sesion = usarSesion();
  const avisosDePresupuesto = ref<string[]>([]);
  const seOfrece = () => sesion.moduloActivo('presupuestos') && sesion.puede('compras.ordenes.ver-precios');

  async function preguntar(id: string): Promise<void> {
    try {
      avisosDePresupuesto.value = (await apiOrdenes.presupuesto(id)).avisos;
    } catch {
      avisosDePresupuesto.value = [];
    }
  }

  watch(
    () => [orden.value?.id, orden.value?.revision, orden.value?.estado].join(),
    () => {
      if (orden.value && seOfrece()) void preguntar(orden.value.id);
    },
  );
  return { avisosDePresupuesto };
}
