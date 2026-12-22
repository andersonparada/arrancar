<script setup lang="ts">
import { Info } from 'lucide-vue-next';

/** Lo que el servidor aclara de este reporte (qué cuenta, qué no, desde dónde se ve): sale también en papel. */
defineProps<{ notas: string[] }>();
</script>

<template>
  <aside
    v-if="notas.length"
    aria-label="Notas del reporte"
    class="rounded-xl bg-tierra-50 px-4 py-3 text-sm text-tierra-700 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:text-tierra-200 dark:ring-tierra-700"
  >
    <ul class="space-y-1.5">
      <li v-for="nota in notas" :key="nota" class="flex items-start gap-2">
        <Info class="mt-0.5 size-4 shrink-0 text-tierra-400 print:hidden" aria-hidden="true" />
        <span>{{ nota }}</span>
      </li>
    </ul>
  </aside>
</template>
