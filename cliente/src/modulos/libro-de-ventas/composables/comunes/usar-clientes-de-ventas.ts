import { computed, onMounted, ref } from 'vue';
import { apiDocumentos, type ClienteParaVentas } from '../../servicios/documentos.api';

/** Los clientes por nombre, para filtros y para poner nombre a lo que solo trae su id. */
export const nombresDeClientes = (clientes: readonly ClienteParaVentas[]): Map<string, string> =>
  new Map(clientes.map((cliente) => [cliente.id, cliente.nombre]));

/**
 * Los clientes de la cuenta. Si el usuario no puede verlos, la lista queda vacía: no es motivo para impedirle ver
 * sus retenciones, solo se muestran sin el nombre del cliente.
 */
export function usarClientesDeVentas() {
  const clientes = ref<ClienteParaVentas[]>([]);
  const nombres = computed(() => nombresDeClientes(clientes.value));
  onMounted(async () => {
    clientes.value = await apiDocumentos.listarClientes().catch(() => []);
  });
  return { clientes, nombreDe: (id: string): string | null => nombres.value.get(id) ?? null };
}
