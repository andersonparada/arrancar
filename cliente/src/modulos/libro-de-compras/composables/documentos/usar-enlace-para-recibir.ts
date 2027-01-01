import { computed, ref, watchEffect } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { apiPorRecibirEnBodega } from '../../servicios/por-recibir.api';
import { quedaPorRecibir, rutaParaRecibirEnBodega } from './para-recibir-en-bodega';

/** La ruta para recibirla, solo mientras le quede algo por entrar a la bodega. */
export function usarEnlaceParaRecibir(ficha: () => FichaDeDocumento) {
  const sesion = usarSesion();
  const posible = computed(() =>
    sesion.moduloActivo('inventarios') && sesion.puede('inventarios.recepciones.ver')
      ? rutaParaRecibirEnBodega(ficha())
      : null,
  );
  const queda = ref(false);

  watchEffect(async () => {
    queda.value = false;
    if (!posible.value) return;
    const { id } = ficha();
    try {
      const { lineas } = await apiPorRecibirEnBodega.listar();
      queda.value = quedaPorRecibir(lineas, id);
    } catch {
      // Sin saberlo se ofrece igual: la bandeja dirá si no hay nada.
      queda.value = true;
    }
  });

  return computed(() => (queda.value ? posible.value : null));
}
