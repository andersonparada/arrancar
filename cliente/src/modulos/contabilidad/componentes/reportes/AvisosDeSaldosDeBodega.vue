<script setup lang="ts">
import { computed } from 'vue';
import { avisosDeSaldosDeBodega, type SaldosDeBodegaDelReporte } from '../../composables/reportes/saldos-de-bodega';

const props = defineProps<{ reporte: SaldosDeBodegaDelReporte }>();
const avisos = computed(() => avisosDeSaldosDeBodega(props.reporte));
</script>

<template>
  <p
    v-for="aviso in avisos"
    :key="aviso.texto"
    class="mb-3 rounded-xl p-3 text-sm"
    :class="
      aviso.deAtencion
        ? 'bg-trigo-300/40 text-tierra-900 ring-1 ring-trigo-500/40 dark:bg-trigo-500/15 dark:text-trigo-300'
        : 'bg-tierra-100 text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200'
    "
    role="status"
  >
    {{ aviso.texto }}
  </p>
</template>
