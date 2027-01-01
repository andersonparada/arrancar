import { computed, ref } from 'vue';
import { usarProveedoresPorLigar } from '../por-facturar/usar-entradas-por-ligar';
import { esResto } from './notas-de-la-linea';
import { usarAplicarNota } from './usar-aplicar-nota';
import { usarDescartadas } from './usar-descartadas';
import { usarDescarte } from './usar-descarte';
import { usarDevolucion } from './usar-devolucion';
import { usarPorRecibir } from './usar-por-recibir';
import { usarRebaja } from './usar-rebaja';
import { usarRecepcion } from './usar-recepcion';
import { usarResto } from './usar-resto';

export type PestanaDePorRecibir = 'por-recibir' | 'descartadas';

/** Las ventanas de lo que se hace con una línea que no se recibe: notas de crédito, restos y descartes. */
function usarAccionesDeLinea(alTerminar: () => Promise<void>) {
  const devolucion = usarDevolucion(alTerminar);
  const rebaja = usarRebaja(alTerminar);
  const descarte = usarDescarte(alTerminar);
  const resto = usarResto(alTerminar);
  const nota = usarAplicarNota({
    nunca_llego: resto.abrirConNota,
    devolvi: devolucion.abrir,
    bajo_precio: rebaja.abrir,
    bajo_flete: rebaja.abrirFlete,
    no_es_mercaderia: (linea) => (esResto(linea) ? resto.abrir(linea) : descarte.abrir(linea)),
  });
  return { devolucion, rebaja, descarte, resto, nota };
}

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
    proveedoresPorLigar: usarProveedoresPorLigar(),
    recepcion: usarRecepcion(alTerminar),
    ...usarAccionesDeLinea(alTerminar),
    descartadas: usarDescartadas(
      computed(() => pestana.value === 'descartadas'),
      alTerminar,
    ),
  };
}
