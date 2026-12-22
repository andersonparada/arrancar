<script setup lang="ts">
import { Info } from 'lucide-vue-next';

/** Lo que falta o hay que revisar antes de leer las cifras; también sale impreso. */
defineProps<{ avisos: string[] }>();
</script>

<template>
  <ul v-if="avisos.length" class="space-y-2" aria-label="Avisos del reporte">
    <li
      v-for="aviso in avisos"
      :key="aviso"
      class="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 print:bg-transparent dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800"
    >
      <Info class="mt-0.5 size-4 shrink-0 print:hidden" aria-hidden="true" />
      <span>{{ aviso }}</span>
    </li>
  </ul>
</template>
