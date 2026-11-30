<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';

/** Avisos que informan y no bloquean: libros atrasados (P-5) o pocos folios habilitados. */
defineProps<{ avisos: string[] }>();
</script>

<template>
  <ul v-if="avisos.length" class="mb-4 space-y-2" aria-label="Avisos de los libros">
    <li
      v-for="aviso in avisos"
      :key="aviso"
      role="status"
      class="flex items-start gap-2 rounded-xl bg-trigo-300/40 p-3 text-sm text-tierra-900 ring-1 ring-trigo-500/40 dark:bg-trigo-500/15 dark:text-trigo-300"
    >
      <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span class="min-w-0 wrap-break-word">{{ aviso }}</span>
    </li>
  </ul>
</template>
