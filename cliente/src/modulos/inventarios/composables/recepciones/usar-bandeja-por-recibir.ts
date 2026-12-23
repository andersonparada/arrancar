import { computed, ref } from 'vue';
import { usarDescartadas } from './usar-descartadas';
import { usarDescarte } from './usar-descarte';
import { usarDevolucion } from './usar-devolucion';
import { usarPorRecibir } from './usar-por-recibir';
import { usarRebaja } from './usar-rebaja';
import { usarRecepcion } from './usar-recepcion';

export type PestanaDePorRecibir = 'por-recibir' | 'descartadas';

/** Todo lo que se hace desde la pantalla «Por recibir»; al terminar cualquier acción la bandeja se vuelve a traer. */
export function usarBandejaPorRecibir() {
  const lista = usarPorRecibir();
  const pestana = ref<PestanaDePorRecibir>('por-recibir');
  const alTerminar = async () => {
    lista.limpiarSeleccion();
    await lista.recargar();
  };
  return {
    pestana,
    lista,
    recepcion: usarRecepcion(alTerminar),
    devolucion: usarDevolucion(alTerminar),
    rebaja: usarRebaja(alTerminar),
    descarte: usarDescarte(alTerminar),
    descartadas: usarDescartadas(
      computed(() => pestana.value === 'descartadas'),
      alTerminar,
    ),
  };
}
