import { ref, type Ref } from 'vue';
import { apiAplicaciones } from '../../servicios/aplicaciones.api';
import { apiSaldos } from '../../servicios/saldos.api';
import type { SaldoAFavor } from '../../servicios/tipos-de-saldos';
import type { SaldosDelCliente } from '../../servicios/tipos-de-aplicaciones';
import { usarLecturaPorId } from '../aplicaciones/usar-saldos-del-cliente';

/** De dónde sale lo que el cliente tiene a favor y, si se puede ver, lo que todavía debe. */
export function usarSaldoDelCliente(clienteId: Ref<string | null>, verDocumentos: Ref<boolean>) {
  const favor = usarLecturaPorId<SaldoAFavor | null>(clienteId, {
    vacio: null,
    leer: (id) => apiSaldos.saldoAFavor(id),
    respaldo: 'No se pudo traer el saldo a favor del cliente.',
  });
  const sinFacturas = ref(null);
  const deuda = usarLecturaPorId<SaldosDelCliente | null>(clienteId, {
    vacio: sinFacturas.value,
    leer: (id) => (verDocumentos.value ? apiAplicaciones.saldos(id) : Promise.resolve(null)),
    respaldo: 'No se pudo traer lo que debe el cliente.',
  });
  const recargar = (): Promise<unknown> => Promise.all([favor.recargar(), deuda.recargar()]);
  return { favor, deuda, recargar };
}
