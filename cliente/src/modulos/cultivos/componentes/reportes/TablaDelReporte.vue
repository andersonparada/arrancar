<script setup lang="ts">
import { computed } from 'vue';
import {
  esColumnaNumerica,
  filasDeVista,
  type FilaDeVista,
  type TablaConTotales,
  type TonoDeFila,
} from '../../composables/reportes/vista-de-reporte';
import type { ColumnaDeReporte } from '../../servicios/reportes.api';
import CeldaDelReporte from './CeldaDelReporte.vue';
import TarjetasDelReporte from './TarjetasDelReporte.vue';

/**
 * Una tabla armada con las columnas que manda el servidor. En pantallas anchas y en papel es una tabla que se desliza
 * dentro de su tarjeta, con la primera columna fija; en el celular cada fila es una tarjeta.
 */
const props = defineProps<{ titulo: string; columnas: ColumnaDeReporte[]; datos: TablaConTotales }>();
const filas = computed(() => filasDeVista(props.datos));

const TONOS: Record<TonoDeFila, string> = {
  normal: 'bg-white dark:bg-tierra-800',
  aviso: 'bg-amber-50 dark:bg-amber-950',
  subtotal: 'bg-tierra-50 font-medium dark:bg-tierra-700',
  total: 'bg-tierra-100 font-semibold dark:bg-tierra-700',
};
/** En las filas de suma solo sale lo que se suma: lo demás queda en blanco, sin raya. */
const mostrar = (fila: FilaDeVista, columna: ColumnaDeReporte): boolean =>
  (fila.tono !== 'total' && fila.tono !== 'subtotal') || (fila.celdas[columna.clave] ?? null) !== null;
const alinear = (columna: ColumnaDeReporte): string =>
  esColumnaNumerica(columna) ? 'text-right tabular-nums whitespace-nowrap' : 'text-left';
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
            v-for="columna in columnas"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 align-bottom font-medium print:px-1"
            :class="esColumnaNumerica(columna) ? 'text-right' : 'text-left'"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="(fila, numero) in filas" :key="numero" :class="TONOS[fila.tono]">
          <template v-for="(columna, indice) in columnas" :key="columna.clave">
            <th
              v-if="indice === 0"
              scope="row"
              class="sticky left-0 bg-inherit px-3 py-2 text-left align-top font-medium print:static print:px-1"
            >
              <template v-if="fila.rotulo">{{ fila.rotulo }}</template>
              <CeldaDelReporte v-else :columna="columna" :celda="fila.celdas[columna.clave]" />
            </th>
            <td v-else class="px-3 py-2 align-top print:px-1" :class="alinear(columna)">
              <CeldaDelReporte v-if="mostrar(fila, columna)" :columna="columna" :celda="fila.celdas[columna.clave]" />
            </td>
          </template>
        </tr>
      </tbody>
    </table>
  </div>
  <TarjetasDelReporte :titulo="titulo" :columnas="columnas" :filas="filas" />
</template>
