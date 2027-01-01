<script setup lang="ts">
import { computed } from 'vue';
import {
  anchoDe,
  columnasDeLaTarjeta,
  esNumerica,
  filasDeVista,
  textoDeCelda,
} from '../../composables/reportes/celdas-de-reporte';
import type { ColumnaDeReporte, TablaDeReporte } from '../../servicios/reportes.api';
import CeldaDelReporte from './CeldaDelReporte.vue';

/**
 * Una tabla con las columnas que manda el servidor. En pantallas anchas y en papel es una tabla que se desliza dentro
 * de su tarjeta, con la primera columna fija; en el celular cada fila es una tarjeta (con `sinTarjetas` las pone
 * quien la usa).
 */
const props = defineProps<{ titulo: string; datos: TablaDeReporte; sinTarjetas?: boolean }>();
const filas = computed(() => filasDeVista(props.datos));
const primera = computed<ColumnaDeReporte | undefined>(() => props.datos.columnas[0]);
const titular = (celdas: Record<string, unknown>, esTotal: boolean): string =>
  esTotal ? 'Totales' : textoDeCelda(primera.value!, celdas[primera.value!.clave] as string);
</script>

<template>
  <div
    class="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 sm:block print:block print:overflow-visible print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
    tabindex="0"
    role="region"
    :aria-label="titulo"
  >
    <table class="w-full text-sm print:text-[0.65rem]">
      <caption class="sr-only">
        {{
          titulo
        }}
      </caption>
      <thead class="text-xs text-tierra-500 dark:text-tierra-300">
        <tr class="border-b border-tierra-200 dark:border-tierra-700">
          <th
            v-for="columna in datos.columnas"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 align-bottom font-medium print:px-1"
            :class="esNumerica(columna) ? 'text-right' : 'text-left'"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr
          v-for="(fila, numero) in filas"
          :key="numero"
          :class="fila.esTotal ? 'bg-tierra-100 font-semibold dark:bg-tierra-700' : 'bg-white dark:bg-tierra-800'"
        >
          <th
            scope="row"
            class="sticky left-0 bg-inherit px-3 py-2 text-left font-medium print:static print:px-1"
            :class="primera && anchoDe(primera)"
          >
            {{ titular(fila.celdas, fila.esTotal) }}
          </th>
          <td
            v-for="columna in datos.columnas.slice(1)"
            :key="columna.clave"
            class="px-3 py-2 align-top print:px-1"
            :class="[esNumerica(columna) ? 'text-right whitespace-nowrap tabular-nums' : 'text-left', anchoDe(columna)]"
          >
            <CeldaDelReporte
              v-if="!fila.esTotal || fila.celdas[columna.clave] != null"
              :columna="columna"
              :celdas="fila.celdas"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <ul v-if="!sinTarjetas" class="space-y-2 sm:hidden print:hidden" :aria-label="titulo">
    <li
      v-for="(fila, numero) in filas"
      :key="numero"
      class="rounded-xl p-3 ring-1 ring-tierra-200/70 dark:ring-tierra-700"
      :class="fila.esTotal ? 'bg-tierra-100 dark:bg-tierra-700' : 'bg-white dark:bg-tierra-800/60'"
    >
      <p class="mb-1 font-semibold break-words">{{ titular(fila.celdas, fila.esTotal) }}</p>
      <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <template v-for="columna in columnasDeLaTarjeta(datos.columnas, fila)" :key="columna.clave">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ columna.titulo }}</dt>
          <dd class="text-right break-words tabular-nums">
            <CeldaDelReporte :columna="columna" :celdas="fila.celdas" />
          </dd>
        </template>
      </dl>
    </li>
  </ul>
</template>
