import { computed, ref, watch } from 'vue';
import { apiMostrador, type CreditoDelCliente } from '../../servicios/mostrador.api';
import type { ClienteDeCaja } from '../../servicios/tipos-de-pagos-en-caja';
import { usarBusquedaDeCliente } from '../pagos-en-caja/usar-datos-del-pago';

/** El saldo y el límite del cliente, solo cuando se le va a fiar. */
function usarCredito(clienteId: () => string | null) {
  const credito = ref<CreditoDelCliente | null>(null);
  const fallo = ref(false);
  watch(clienteId, async (id) => {
    credito.value = null;
    fallo.value = false;
    if (!id) return;
    try {
      const traido = await apiMostrador.creditoDelCliente(id);
      if (id === clienteId()) credito.value = traido;
    } catch {
      if (id === clienteId()) fallo.value = true;
    }
  });
  return { credito, fallo };
}

/** A quién se le vende: sin elegir es «Cliente de mostrador»; se busca por nombre o NIT. */
export function usarClienteDeLaVenta(seFia: () => boolean) {
  const cliente = ref<ClienteDeCaja | null>(null);
  const buscador = ref(false);
  const busqueda = usarBusquedaDeCliente((texto) => apiMostrador.buscarClientes(texto));
  const clienteId = computed(() => cliente.value?.id ?? null);

  function elegir(elegido: ClienteDeCaja | null): void {
    cliente.value = elegido;
    buscador.value = false;
    busqueda.texto.value = '';
    busqueda.resultados.value = [];
  }

  return {
    cliente,
    clienteId,
    buscador,
    busqueda,
    elegir,
    ...usarCredito(() => (seFia() ? clienteId.value : null)),
  };
}

export type ClienteDeLaVenta = ReturnType<typeof usarClienteDeLaVenta>;
