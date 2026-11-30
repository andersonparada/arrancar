<script setup lang="ts">
import type { PestanaDeLaBandeja } from '../../composables/cheques-anulados/usar-cheques-anulados';

/** Pendientes o ya decididos; son dos botones con estado, uno junto al otro, que caben en un celular. */
const pestana = defineModel<PestanaDeLaBandeja>({ required: true });
const opciones: { valor: PestanaDeLaBandeja; texto: string }[] = [
  { valor: 'pendientes', texto: 'Pendientes' },
  { valor: 'decididos', texto: 'Ya decididos' },
];
</script>

<template>
  <div
    role="group"
    aria-label="Qué cheques ver"
    class="mb-4 inline-flex gap-1 rounded-xl bg-tierra-100 p-1 dark:bg-tierra-800"
  >
    <button
      v-for="opcion in opciones"
      :key="opcion.valor"
      type="button"
      :aria-pressed="pestana === opcion.valor"
      class="rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
      :class="
        pestana === opcion.valor
          ? 'bg-white text-tierra-900 shadow-sm dark:bg-tierra-600 dark:text-white'
          : 'text-tierra-700 hover:bg-white/60 dark:text-tierra-200 dark:hover:bg-tierra-700'
      "
      @click="pestana = opcion.valor"
    >
      {{ opcion.texto }}
    </button>
  </div>
</template>
