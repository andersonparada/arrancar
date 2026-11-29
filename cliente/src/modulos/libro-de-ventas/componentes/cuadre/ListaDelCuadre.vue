<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { filasOcultas } from '../../composables/cuadre/detalles-del-cuadre';
import { TEXTO_SIN_DIFERENCIAS } from '../../textos-del-cuadre';

/** Una de las listas del cuadre: su título, qué significa, cuántas hay y, en el slot, las tarjetas. */
const props = defineProps<{ titulo: string; ayuda: string; total: number; mostradas: number }>();
const ocultas = computed(() => filasOcultas(props.mostradas, props.total));
</script>

<template>
  <section class="mb-8" :aria-label="titulo">
    <div class="mb-1 flex flex-wrap items-center gap-2">
      <h2 class="text-lg font-semibold">{{ titulo }}</h2>
      <InsigniaBase :tono="total === 0 ? 'campo' : 'rojo'">{{ total }}</InsigniaBase>
    </div>
    <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda }}</p>
    <p v-if="total === 0" class="text-sm text-tierra-500">{{ TEXTO_SIN_DIFERENCIAS }}</p>
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <slot />
    </ul>
    <p v-if="ocultas > 0" class="mt-2 text-sm text-tierra-500" role="status">
      Se muestran {{ mostradas }} de {{ total }}. Corrija estas y vuelva a consultar para ver el resto.
    </p>
  </section>
</template>
