import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiContraReal, type ContraReal } from '../../servicios/contra-real.api';

/** El reporte del presupuesto elegido; si se cambia antes de que llegue, la respuesta vieja se descarta. */
export function usarReporte(elegido: Ref<string | null>) {
  const avisos = usarAvisos();
  const reporte = ref<ContraReal | null>(null);
  const cargando = ref(false);
  const fallo = ref(false);

  async function cargar(): Promise<void> {
    const id = elegido.value;
    if (!id) return;
    [cargando.value, fallo.value, reporte.value] = [true, false, null];
    try {
      const respuesta = await apiContraReal.obtener(id);
      if (id === elegido.value) [reporte.value, cargando.value] = [respuesta, false];
    } catch (error) {
      if (id !== elegido.value) return;
      [fallo.value, cargando.value] = [true, false];
      avisos.error(error instanceof Error ? error.message : 'No se pudo cargar el reporte.');
    }
  }

  watch(elegido, cargar);
  return { reporte, cargando, fallo, cargar };
}
