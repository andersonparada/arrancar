import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiChequesAnulados } from '../../servicios/cheques-anulados.api';
import type { ProveedorElegible } from '../../servicios/tipos-de-cheques-anulados';
import { opcionesDeProveedoresElegibles } from './edicion-de-decision';

/** Los proveedores para elegir en las ventanas; se traen la primera vez que se necesitan. */
export function usarProveedoresElegibles() {
  const proveedores = ref<ProveedorElegible[]>([]);
  let traidos = false;
  async function asegurar(): Promise<void> {
    if (traidos) return;
    try {
      proveedores.value = await apiChequesAnulados.listarProveedores();
      traidos = true;
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo cargar la lista de proveedores.');
    }
  }
  const opciones = computed(() => opcionesDeProveedoresElegibles(proveedores.value));
  const nombreDe = (id: string | null): string => proveedores.value.find((p) => p.id === id)?.nombre ?? '';
  return { opciones, asegurar, nombreDe };
}
