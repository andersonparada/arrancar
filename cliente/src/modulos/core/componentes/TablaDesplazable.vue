<script setup lang="ts">
import { onBeforeUnmount, onMounted, onUpdated, ref } from 'vue';
import { alinearColumnas, quedaPorVerALaDerecha, soltarColumnas } from '../composables/desplazamiento';

/**
 * La caja de una tabla ancha: la página no se desborda y, si queda tabla escondida a la derecha, lo dice. La última
 * columna que lleve `COLUMNA_FIJA` se queda a la vista y ninguna queda cortada a medias debajo de ella.
 */
defineProps<{ etiqueta: string }>();

const caja = ref<HTMLElement | null>(null);
const sigue = ref(false);
const medir = (): void => {
  sigue.value = caja.value !== null && quedaPorVerALaDerecha(caja.value);
};
const acomodar = (): void => {
  if (caja.value) alinearColumnas(caja.value);
  medir();
};
/** En papel no hay columna fija: la tabla sale con sus anchos. */
const alImprimir = (): void => {
  if (caja.value) soltarColumnas(caja.value);
};
let observador: ResizeObserver | undefined;

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && caja.value) {
    observador = new ResizeObserver(acomodar);
    observador.observe(caja.value);
  }
  window.addEventListener('beforeprint', alImprimir);
  window.addEventListener('afterprint', acomodar);
  acomodar();
});
onUpdated(acomodar);
onBeforeUnmount(() => {
  observador?.disconnect();
  window.removeEventListener('beforeprint', alImprimir);
  window.removeEventListener('afterprint', acomodar);
});
</script>

<template>
  <p v-if="sigue" class="mb-1 text-right text-sm font-medium text-tierra-700 print:hidden dark:text-tierra-200">
    Hay más columnas: deslice la tabla hacia la derecha.
  </p>
  <div
    ref="caja"
    class="max-w-full overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 focus-visible:outline-2 dark:bg-tierra-800/60 dark:ring-tierra-700"
    role="region"
    :aria-label="etiqueta"
    tabindex="0"
    @scroll.passive="medir"
  >
    <slot />
  </div>
</template>
