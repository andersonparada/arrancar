<script setup lang="ts">
import type { TablaDeVista } from '../../composables/reportes/tipos-de-vista';

/**
 * Una tabla de reporte. En el celular se desliza dentro de su tarjeta, sin mover la página; al imprimir se
 * despliega completa. Las filas con `enfasis` (totales) van en negrita.
 */
defineProps<{ tabla: TablaDeVista }>();
</script>

<template>
  <div
    class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 print:overflow-visible print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
    tabindex="0"
    :aria-label="tabla.descripcion"
  >
    <table class="w-full text-left text-sm print:text-xs">
      <caption class="sr-only">
        {{
          tabla.descripcion
        }}
      </caption>
      <thead class="border-b border-tierra-100 text-xs tracking-wide text-tierra-500 uppercase dark:border-tierra-700">
        <tr>
          <th
            v-for="columna in tabla.columnas"
            :key="columna.clave"
            scope="col"
            class="px-4 py-3 font-medium whitespace-nowrap"
            :class="{ 'text-right': columna.derecha }"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr
          v-for="fila in tabla.filas"
          :key="fila.id"
          :class="{ 'bg-tierra-50 font-semibold dark:bg-tierra-800': fila.enfasis }"
        >
          <td
            v-for="columna in tabla.columnas"
            :key="columna.clave"
            class="px-4 py-2.5 align-top"
            :class="columna.derecha ? 'text-right tabular-nums' : 'min-w-28'"
          >
            {{ fila.celdas[columna.clave] }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
