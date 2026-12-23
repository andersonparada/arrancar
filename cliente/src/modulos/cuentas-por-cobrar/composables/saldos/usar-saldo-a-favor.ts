import { computed, ref } from 'vue';
import { usarClientesDelCobro } from '../cobros/usar-datos-del-cobro';
import { usarAplicarRecibo } from './usar-aplicar-recibo';
import { usarCruce } from './usar-cruce';
import { usarPermisosDeSaldos } from './usar-permisos-de-saldos';
import { usarSaldoDelCliente } from './usar-saldo-del-cliente';

/** La pantalla «Saldos a favor»: el cliente, lo que tiene a favor, aplicarlo a facturas y cruzarlo. */
export function usarSaldoAFavor(clienteInicial: string | null) {
  const permisos = usarPermisosDeSaldos();
  const clientes = usarClientesDelCobro();
  const clienteId = ref<string | null>(clienteInicial);
  const saldo = usarSaldoDelCliente(clienteId, permisos.verDocumentos);
  const cargos = computed(() => saldo.deuda.datos.value?.cargos ?? []);
  const nombre = () => clientes.clientes.value.find(({ id }) => id === clienteId.value)?.nombre ?? '';
  const aplicar = usarAplicarRecibo({
    recibos: computed(() => saldo.favor.datos.value?.recibos ?? []),
    cargos,
    cliente: nombre,
    alTerminar: saldo.recargar,
  });
  return { permisos, clientes, clienteId, saldo, cargos, aplicar, cruce: usarCruce(cargos, saldo.recargar) };
}
