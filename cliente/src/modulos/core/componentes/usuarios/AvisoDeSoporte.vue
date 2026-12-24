<script setup lang="ts">
import { Info } from 'lucide-vue-next';

/** La única explicación de por qué a soporte le faltan botones; sin líneas, no se muestra. */
defineProps<{ lineas: readonly string[] }>();
</script>

<template>
  <div
    v-if="lineas.length"
    role="note"
    class="mb-4 flex items-start gap-3 rounded-xl border border-trigo-400 bg-trigo-300/20 p-4 text-sm text-tierra-800 dark:border-trigo-500/50 dark:bg-tierra-800 dark:text-tierra-100"
  >
    <Info class="mt-0.5 size-5 shrink-0 text-trigo-500" aria-hidden="true" />
    <div class="min-w-0 space-y-1">
      <p v-for="linea in lineas" :key="linea">{{ linea }}</p>
    </div>
  </div>
</template>
