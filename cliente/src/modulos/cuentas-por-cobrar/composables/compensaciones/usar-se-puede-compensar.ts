import { ref, watch } from 'vue';
import { apiCompensaciones } from '../../servicios/compensaciones.api';
import { hayEnLosDosLados } from './se-puede-compensar';
import { usarPermisosDeCompensaciones } from './usar-permisos-de-compensaciones';

/**
 * Si con esta persona se ofrece compensar: que además sea proveedor y que haya saldo en los dos lados lo dice el
 * servidor con la propuesta; si la niega, no se ofrece nada.
 */
export function usarSePuedeCompensar(clienteId: () => string) {
  const { registrar } = usarPermisosDeCompensaciones();
  const sePuede = ref(false);
  async function revisar(): Promise<void> {
    const id = clienteId();
    sePuede.value = false;
    if (!registrar.value || !id) return;
    const propuesta = await apiCompensaciones.proponer(id).catch(() => null);
    if (id === clienteId()) sePuede.value = !!propuesta && hayEnLosDosLados(propuesta);
  }
  watch([clienteId, registrar], revisar, { immediate: true });
  return sePuede;
}
