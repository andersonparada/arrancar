<script setup lang="ts">
import { textoDeCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import type { Lote } from '../../servicios/lotes.api';

/** Los lotes por cabezas como botones grandes: un toque y se anota. */
defineProps<{ lotes: Lote[] }>();
const elegido = defineModel<string | null>({ required: true });
</script>

<template>
  <div role="radiogroup" aria-label="Lote" class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
    <button
      v-for="lote in lotes"
      :key="lote.id"
      type="button"
      role="radio"
      :aria-checked="lote.id === elegido"
      class="min-h-14 min-w-0 rounded-xl border p-3 text-left focus:outline-none focus:ring-2 focus:ring-campo-500"
      :class="
        lote.id === elegido
          ? 'border-campo-600 bg-campo-50 dark:bg-tierra-800'
          : 'border-tierra-200 dark:border-tierra-700'
      "
      @click="elegido = lote.id"
    >
      <span class="block truncate font-semibold">{{ lote.nombre }}</span>
      <span class="block truncate text-sm text-tierra-600 dark:text-tierra-300">
        {{ textoDeCabezas(lote.cabezas) }} · {{ lote.localidadNombre }}
      </span>
    </button>
  </div>
</template>
