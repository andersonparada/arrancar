<script setup lang="ts">
import { VISTAS_DE_LINEAS, type VistaDeLineas } from '../../composables/inventarios/lineas-de-inventario';

/** «Pendientes / Contadas / Todas»: lo que falta es lo primero que se ve al contar. */
const vista = defineModel<VistaDeLineas>({ required: true });
</script>

<template>
  <div role="group" aria-label="Qué activos ver" class="flex gap-1 rounded-xl bg-tierra-100 p-1 dark:bg-tierra-800">
    <button
      v-for="opcion in VISTAS_DE_LINEAS"
      :key="opcion.valor"
      type="button"
      :aria-pressed="vista === opcion.valor"
      class="flex-1 rounded-lg px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
      :class="
        vista === opcion.valor
          ? 'bg-white shadow-sm dark:bg-tierra-700'
          : 'text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white'
      "
      @click="vista = opcion.valor"
    >
      {{ opcion.texto }}
    </button>
  </div>
</template>
