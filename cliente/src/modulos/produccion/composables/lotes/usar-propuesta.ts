import { computed, ref, type Ref } from 'vue';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiLotes, type PropuestaDeLote } from '../../servicios/lotes.api';
import type { EdicionDeLote } from './edicion-de-lote';
import { conPropuesta } from './edicion-de-lote';
import { llaveDe, llaveDeLaRespuesta, pedidoDe, type PedidoDePropuesta } from './pedido-de-propuesta';

/** Lo que se sabe de la propuesta que está a la vista. */
interface Estado {
  propuesta: Ref<PropuestaDeLote | null>;
  error: Ref<string | null>;
  traida: string;
  turno: number;
}

async function traer(estado: Estado, edicion: Ref<EdicionDeLote>, pedido: PedidoDePropuesta): Promise<void> {
  const anterior = estado.propuesta.value;
  const mio = ++estado.turno;
  try {
    const nueva = await apiLotes.proponer(pedido.recetaId, pedido.fecha, pedido.preparada);
    if (mio !== estado.turno) return;
    estado.traida = llaveDeLaRespuesta(pedido, nueva);
    edicion.value = conPropuesta(edicion.value, nueva, anterior);
    estado.propuesta.value = nueva;
    estado.error.value = null;
  } catch (fallo) {
    if (mio !== estado.turno) return;
    estado.propuesta.value = null;
    estado.traida = '';
    edicion.value = { ...edicion.value, filas: [] };
    estado.error.value = fallo instanceof Error ? fallo.message : 'No se pudo traer la receta.';
  }
}

/** Trae lo que debería salir cada vez que cambia la receta, la fecha o para cuántos se preparó. */
export function usarPropuesta(edicion: Ref<EdicionDeLote>) {
  const estado: Estado = { propuesta: ref(null), error: ref(null), traida: '', turno: 0 };

  async function actualizar(): Promise<void> {
    const pedido = pedidoDe(edicion.value, estado.propuesta.value);
    if (!pedido || llaveDe(pedido) === estado.traida) return;
    await traer(estado, edicion, pedido);
  }

  const olvidar = (): void => {
    estado.propuesta.value = null;
    estado.traida = '';
  };

  const loPedido = computed(() => `${edicion.value.recetaId}|${edicion.value.fecha}|${edicion.value.preparada}`);
  alDejarDeEscribir(loPedido, actualizar);
  return { propuesta: estado.propuesta, errorDePropuesta: estado.error, actualizar, olvidar };
}
