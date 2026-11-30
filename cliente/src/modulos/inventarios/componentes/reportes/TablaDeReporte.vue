<script setup lang="ts">
import { computed } from 'vue';
import { bloquesDeReporte, esColumnaNumerica } from '../../composables/reportes/bloques-de-reporte';
import { formatearCelda } from '../../composables/reportes/formato-de-celda';
import type { ReporteDeInventarios } from '../../servicios/reportes.api';

/** El reporte como tabla (pantallas anchas y papel); los grupos llevan su título y los totales van en negrita. */
const props = defineProps<{ reporte: ReporteDeInventarios }>();
const bloques = computed(() => bloquesDeReporte(props.reporte.filas));
</script>

<template>
  <div
    class="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 sm:block dark:bg-tierra-800/60 dark:ring-tierra-700 print:block print:overflow-visible print:ring-0"
  >
    <table class="min-w-full text-sm print:text-xs">
      <caption class="sr-only">
        {{
          reporte.titulo
        }}
      </caption>
      <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
        <tr>
          <th
            v-for="columna in reporte.columnas"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 font-medium"
            :class="{ 'text-right': esColumnaNumerica(columna) }"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody
        v-for="(bloque, indice) in bloques"
        :key="indice"
        class="divide-y divide-tierra-100 dark:divide-tierra-700"
      >
        <tr v-if="bloque.grupo" class="bg-tierra-100/70 dark:bg-tierra-700/40">
          <th :colspan="reporte.columnas.length" scope="colgroup" class="px-3 py-1.5 text-left text-sm font-semibold">
            {{ bloque.grupo }}
          </th>
        </tr>
        <tr
          v-for="(fila, posicion) in bloque.filas"
          :key="posicion"
          :class="fila.esTotal ? 'bg-tierra-50 font-semibold dark:bg-tierra-800' : ''"
        >
          <td
            v-for="columna in reporte.columnas"
            :key="columna.clave"
            class="px-3 py-2 align-top"
            :class="esColumnaNumerica(columna) ? 'text-right tabular-nums' : ''"
          >
            {{ formatearCelda(fila.celdas[columna.clave], columna, fila.esTotal) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
