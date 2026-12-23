<script setup lang="ts">
import {
  formatearCeldaDeCartera,
  type Celda,
  type ColumnaDeCartera,
} from '../../composables/reportes-de-cartera/tabla-de-cartera';

/** El contenido de una celda; el detalle largo queda plegado en pantalla y completo en papel. */
defineProps<{ celda: Celda; columna: ColumnaDeCartera; esTotal?: boolean | undefined }>();
</script>

<template>
  <template v-if="columna.tipo === 'detalle' && celda">
    <details class="print:hidden">
      <summary class="cursor-pointer text-campo-800 underline dark:text-campo-300">Ver</summary>
      <p class="mt-1 max-w-md font-mono text-xs break-all whitespace-normal">{{ celda }}</p>
    </details>
    <span class="hidden break-all print:inline">{{ celda }}</span>
  </template>
  <template v-else>{{ formatearCeldaDeCartera(celda, columna, esTotal) }}</template>
</template>
