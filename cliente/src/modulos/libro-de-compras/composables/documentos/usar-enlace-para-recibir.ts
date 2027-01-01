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

  watchEffect(async (alLimpiar) => {
    // Si la ficha cambia con la petición en curso, la respuesta vieja ya no cuenta.
    let vigente = true;
    alLimpiar(() => (vigente = false));
    queda.value = false;
    if (!posible.value) return;
    const { id } = ficha();
    try {
      const { lineas } = await apiPorRecibirEnBodega.listar();
      if (vigente) queda.value = quedaPorRecibir(lineas, id);
    } catch {
      // Sin saberlo se ofrece igual: la bandeja dirá si no hay nada.
      if (vigente) queda.value = true;
    }
  });

  return computed(() => (queda.value ? posible.value : null));
}
