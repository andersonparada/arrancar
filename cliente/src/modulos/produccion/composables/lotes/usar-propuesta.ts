import { computed, ref, type Ref } from 'vue';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiLotes, type PropuestaDeLote } from '../../servicios/lotes.api';
import type { EdicionDeLote } from './edicion-de-lote';
import { conPropuesta } from './edicion-de-lote';
import { conPropuestaDeVarios } from './lote-de-varios';
import { llaveDe, llaveDeLaRespuesta, pedidoDe, type PedidoDePropuesta } from './pedido-de-propuesta';

/** Lo que se sabe de la propuesta que está a la vista. */
interface Estado {
  propuesta: Ref<PropuestaDeLote | null>;
  fallo: Ref<Error | null>;
  traida: string;
  turno: number;
  enCurso: { llave: string; promesa: Promise<void> } | null;
}

/** Si falla, se conservan la propuesta y lo escrito: así se corrige la fecha sin perder nada. */
async function traer(estado: Estado, edicion: Ref<EdicionDeLote>, pedido: PedidoDePropuesta): Promise<void> {
  const anterior = estado.propuesta.value;
  const mio = ++estado.turno;
  // Se quita mientras se pide: si vuelve a fallar con el mismo texto, el campo lo muestra de nuevo.
  estado.fallo.value = null;
  try {
    const { recetaId, fecha, preparada, bodega } = pedido;
    const nueva = await apiLotes.proponer(recetaId, fecha, { preparada, bodega });
    if (mio !== estado.turno) return;
    estado.traida = llaveDeLaRespuesta(pedido, nueva);
    const traer = nueva.rinde === 'varios' ? conPropuestaDeVarios : conPropuesta;
    edicion.value = traer(edicion.value, nueva, anterior);
    estado.propuesta.value = nueva;
    estado.fallo.value = null;
  } catch (error) {
    if (mio !== estado.turno) return;
    estado.fallo.value = error instanceof Error ? error : new Error('No se pudo traer la receta.');
  }
}

/** Deja de esperar lo que se había pedido: ya no hace falta. */
function descartar(estado: Estado): void {
  estado.turno++;
  estado.enCurso = null;
  estado.fallo.value = null;
}

/** Pide la propuesta si hace falta; el mismo pedido en camino no se repite. */
function ponerAlDia(estado: Estado, edicion: Ref<EdicionDeLote>): Promise<void> {
  const pedido = pedidoDe(edicion.value, estado.propuesta.value);
  const llave = pedido && llaveDe(pedido);
  if (!pedido || llave === estado.traida) return Promise.resolve(descartar(estado));
  if (estado.enCurso?.llave === llave) return estado.enCurso.promesa;
  const promesa = traer(estado, edicion, pedido).finally(() => {
    if (estado.enCurso?.promesa === promesa) estado.enCurso = null;
  });
  estado.enCurso = { llave: llave!, promesa };
  return promesa;
}

const esDeLaFecha = (fallo: Error | null): boolean =>
  fallo instanceof ErrorApi && fallo.codigo === 'receta_sin_version_en_la_fecha';

/** Trae lo que debería salir cada vez que cambia la receta, la fecha o para cuántos se preparó. */
export function usarPropuesta(edicion: Ref<EdicionDeLote>) {
  const estado: Estado = { propuesta: ref(null), fallo: ref(null), traida: '', turno: 0, enCurso: null };
  const actualizar = (): Promise<void> => ponerAlDia(estado, edicion);
  const olvidar = (): void => {
    descartar(estado);
    estado.propuesta.value = null;
    estado.traida = '';
  };
  /** Si lo que está a la vista es lo que se pidió; lo que falte escribir lo dice la revisión al guardar. */
  const alDia = (): boolean => {
    const pedido = pedidoDe(edicion.value, estado.propuesta.value);
    return !pedido || llaveDe(pedido) === estado.traida;
  };

  const loPedido = computed(() => {
    const { recetaId, fecha, preparada, bodegaDeInsumosId, sePerdioTodo, filas } = edicion.value;
    // Lo derramado de la materia prima también cambia para cuánto se pide lo demás.
    const perdido = filas.map((fila) => fila.perdida).join(',');
    return `${recetaId}|${fecha}|${preparada}|${bodegaDeInsumosId}|${sePerdioTodo}|${perdido}`;
  });
  alDejarDeEscribir(loPedido, actualizar);
  return {
    propuesta: estado.propuesta,
    errorDePropuesta: computed(() => estado.fallo.value?.message ?? null),
    errorDeFecha: computed(() => (esDeLaFecha(estado.fallo.value) ? estado.fallo.value!.message : null)),
    ...{ actualizar, olvidar, alDia },
  };
}
