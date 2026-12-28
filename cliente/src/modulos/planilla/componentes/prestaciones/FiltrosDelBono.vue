<script setup lang="ts">
import type { Filtro } from '../../composables/prestaciones/resumen-de-bono';

/** Cuántas personas hay en cada situación; tocar una deja solo esas. */
defineProps<{ cuentas: Record<Filtro, number> }>();
const filtro = defineModel<Filtro>({ required: true });
const FILTROS: { clave: Filtro; texto: string }[] = [
  { clave: 'todas', texto: 'Todas' },
  { clave: 'por_corregir', texto: 'Por corregir' },
  { clave: 'listas', texto: 'Listas' },
  { clave: 'no_entran', texto: 'No entran' },
];
</script>

<template>
  <div role="group" aria-label="Filtrar personas" class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
    <button
      v-for="opcion in FILTROS"
      :key="opcion.clave"
      type="button"
      class="rounded-xl px-4 py-2 text-left ring-1 ring-tierra-200 focus-visible:outline-2 focus-visible:outline-campo-500 dark:ring-tierra-700"
      :class="
        filtro === opcion.clave ? 'bg-campo-100 dark:bg-campo-900 ring-campo-500' : 'bg-white dark:bg-tierra-800/60'
      "
      :aria-pressed="filtro === opcion.clave"
      @click="filtro = opcion.clave"
    >
      <span class="block text-xl font-semibold tabular-nums">{{ cuentas[opcion.clave] }}</span>
      <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ opcion.texto }}</span>
    </button>
  </div>
</template>
