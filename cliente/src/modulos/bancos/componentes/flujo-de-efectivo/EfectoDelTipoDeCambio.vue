<script setup lang="ts">
import { computed } from 'vue';
import MontoDelFlujo from './MontoDelFlujo.vue';

/** La línea del reporte «Efecto de las variaciones en el tipo de cambio»; no se muestra si el servidor manda cero. */
const props = defineProps<{ monto: string }>();
const hayEfecto = computed(() => Number(props.monto) !== 0);
</script>

<template>
  <div
    v-if="hayEfecto"
    class="flex justify-between gap-3 rounded-2xl bg-white p-4 text-sm font-medium ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <span>Efecto de las variaciones en el tipo de cambio</span>
    <MontoDelFlujo :monto="monto" />
  </div>
</template>
