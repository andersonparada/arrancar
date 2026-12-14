<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';

/** Un aviso visible (no solo de color) antes de imprimir, cuando la planilla todavía no es definitiva o está anulada. */
defineProps<{ mensaje: string }>();
</script>

<template>
  <p
    role="status"
    class="flex items-start gap-2 rounded-xl bg-trigo-300/30 px-4 py-3 text-sm text-tierra-900 ring-1 ring-trigo-500/40 print:hidden dark:bg-trigo-500/15 dark:text-tierra-100"
  >
    <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    {{ mensaje }}
  </p>
</template>
