<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';

/** Un aviso que el servidor dejó en el estado (no cuadra, hay cuentas sin clasificar); no se corrige desde aquí. */
defineProps<{ texto: string | null }>();
</script>

<template>
  <p
    v-if="texto"
    class="mb-3 flex items-start gap-2 rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300"
    role="alert"
  >
    <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <span>{{ texto }}</span>
  </p>
</template>
