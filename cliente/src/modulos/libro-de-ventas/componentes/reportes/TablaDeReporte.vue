<script setup lang="ts">
import { esNegativa, esNumerica, textoDeCelda } from '../../composables/reportes/celdas-de-reportes';
import type { TablaDeReporte } from '../../composables/reportes/tablas-de-reportes';

/** Tabla genérica de un reporte; se desplaza dentro de su marco para que la página no se desborde en el celular. */
defineProps<{ tabla: TablaDeReporte; etiqueta: string }>();

const alinear = (numerica: boolean) => (numerica ? 'text-right tabular-nums' : 'text-left');
</script>

<template>
  <div
    class="max-w-full overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 focus-visible:outline-2 dark:bg-tierra-800/60 dark:ring-tierra-700 print:overflow-visible print:ring-0"
    role="region"
    :aria-label="etiqueta"
    tabindex="0"
  >
    <table class="w-full min-w-max border-collapse text-sm">
      <caption class="sr-only">
        {{
          etiqueta
        }}
      </caption>
      <thead class="bg-tierra-100 text-xs uppercase text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200">
        <tr>
          <th
            v-for="(columna, indice) in tabla.columnas"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 font-semibold"
            :class="[
              alinear(esNumerica(columna.tipo)),
              indice === 0 ? 'sticky left-0 bg-tierra-100 dark:bg-tierra-800' : '',
            ]"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="(fila, numero) in tabla.filas" :key="numero">
          <template v-for="(columna, indice) in tabla.columnas" :key="columna.clave">
            <th
              v-if="indice === 0"
              scope="row"
              class="sticky left-0 bg-white px-3 py-2 text-left font-medium dark:bg-tierra-800"
            >
              {{ textoDeCelda(columna.tipo, fila[columna.clave]) }}
            </th>
            <td
              v-else
              class="px-3 py-2"
              :class="[
                alinear(esNumerica(columna.tipo)),
                esNegativa(columna.tipo, fila[columna.clave]) ? 'text-red-700 dark:text-red-400' : '',
              ]"
            >
              {{ textoDeCelda(columna.tipo, fila[columna.clave]) }}
            </td>
          </template>
        </tr>
      </tbody>
      <tfoot v-if="tabla.total" class="bg-tierra-50 font-semibold dark:bg-tierra-800">
        <tr>
          <template v-for="(columna, indice) in tabla.columnas" :key="columna.clave">
            <th
              v-if="indice === 0"
              scope="row"
              class="sticky left-0 bg-tierra-50 px-3 py-2 text-left dark:bg-tierra-800"
            >
              {{ tabla.total[columna.clave] }}
            </th>
            <td v-else class="px-3 py-2" :class="alinear(esNumerica(columna.tipo))">
              {{
                tabla.total[columna.clave] === undefined ? '' : textoDeCelda(columna.tipo, tabla.total[columna.clave])
              }}
            </td>
          </template>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
