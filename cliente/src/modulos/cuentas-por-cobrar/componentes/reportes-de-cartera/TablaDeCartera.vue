<script setup lang="ts">
import { esNumerica, type TablaDeCartera } from '../../composables/reportes-de-cartera/tabla-de-cartera';
import CeldaDeCartera from './CeldaDeCartera.vue';

/** El reporte como tabla (pantallas anchas y papel); cada sección lleva su título y los totales van en negrita. */
defineProps<{ tabla: TablaDeCartera; titulo: string }>();
</script>

<template>
  <div
    class="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 sm:block dark:bg-tierra-800/60 dark:ring-tierra-700 print:block print:overflow-visible print:ring-0"
  >
    <table class="min-w-full text-sm print:text-[10px]">
      <caption class="sr-only">
        {{
          titulo
        }}
      </caption>
      <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
        <tr>
          <th
            v-for="columna in tabla.columnas"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 font-medium print:px-1"
            :class="{ 'text-right': esNumerica(columna) }"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody
        v-for="(seccion, indice) in tabla.secciones"
        :key="indice"
        class="divide-y divide-tierra-100 dark:divide-tierra-700"
      >
        <tr v-if="seccion.titulo" class="bg-tierra-100/70 dark:bg-tierra-700/40">
          <th :colspan="tabla.columnas.length" scope="colgroup" class="px-3 py-1.5 text-left text-sm font-semibold">
            {{ seccion.titulo }}
          </th>
        </tr>
        <tr
          v-for="(fila, posicion) in seccion.filas"
          :key="posicion"
          :class="fila.esTotal ? 'bg-tierra-50 font-semibold dark:bg-tierra-800' : ''"
        >
          <td
            v-for="columna in tabla.columnas"
            :key="columna.clave"
            class="px-3 py-2 align-top print:px-1"
            :class="esNumerica(columna) ? 'text-right whitespace-nowrap tabular-nums' : ''"
          >
            <CeldaDeCartera :celda="fila.celdas[columna.clave]" :columna="columna" :es-total="fila.esTotal" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
