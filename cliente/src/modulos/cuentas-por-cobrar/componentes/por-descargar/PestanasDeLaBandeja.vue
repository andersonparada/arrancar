<script setup lang="ts">
import type { EstadoPorDescargar } from '../../servicios/por-descargar.api';

const estado = defineModel<EstadoPorDescargar>({ required: true });
const PESTANAS: { valor: EstadoPorDescargar; texto: string }[] = [
  { valor: 'pendiente', texto: 'Pendientes' },
  { valor: 'sin_descargar', texto: 'Anuladas sin descargar' },
];
</script>

<template>
  <div role="group" aria-label="Qué ver" class="flex flex-wrap gap-2">
    <button
      v-for="pestana in PESTANAS"
      :key="pestana.valor"
      type="button"
      class="min-h-10 rounded-full px-4 text-sm font-medium"
      :class="
        estado === pestana.valor
          ? 'bg-campo-700 text-white dark:bg-campo-600'
          : 'bg-white ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700'
      "
      :aria-pressed="estado === pestana.valor"
      @click="estado = pestana.valor"
    >
      {{ pestana.texto }}
    </button>
  </div>
</template>
