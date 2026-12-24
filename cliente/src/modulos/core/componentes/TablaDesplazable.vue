<script setup lang="ts">
import { onBeforeUnmount, onMounted, onUpdated, ref } from 'vue';
import { quedaPorVerALaDerecha } from '../composables/desplazamiento';

/**
 * La caja de una tabla ancha: la página no se desborda y, si queda tabla escondida a la derecha, lo dice. La última
 * columna que lleve `COLUMNA_FIJA` se queda a la vista.
 */
defineProps<{ etiqueta: string }>();

const caja = ref<HTMLElement | null>(null);
const sigue = ref(false);
const medir = (): void => {
  sigue.value = caja.value !== null && quedaPorVerALaDerecha(caja.value);
};
let observador: ResizeObserver | undefined;

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && caja.value) {
    observador = new ResizeObserver(medir);
    observador.observe(caja.value);
  }
  medir();
});
onUpdated(medir);
onBeforeUnmount(() => observador?.disconnect());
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
