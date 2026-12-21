<script setup lang="ts">
import { computed } from 'vue';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  alineaALaDerecha,
  columnasConDatos,
  nombreDeLaTabla,
  textoDeCeldaDeTexto,
} from '../../composables/reportes/edicion-de-reportes';
import type { CeldaDeReporte, ColumnaDeReporte, FilaDeReporte } from '../../servicios/reportes-de-planilla.api';

/**
 * Una tabla de reporte armada solo con las columnas que manda el servidor (lo que depende de la configuración, del
 * alcance o de los permisos ya viene decidido). La primera columna se queda fija al deslizar en el celular, y la
 * página no se mueve: la tabla se desliza dentro de su tarjeta. Con `sinColumnasVacias` no se ven las columnas sin datos.
 */
const props = defineProps<{
  titulo: string;
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  totales?: FilaDeReporte | null;
  sinColumnasVacias?: boolean;
}>();

const visibles = computed(() =>
  props.sinColumnasVacias ? columnasConDatos(props.columnas, props.filas) : props.columnas,
);

function texto(columna: ColumnaDeReporte, celda: CeldaDeReporte | undefined): string {
  if (celda === null || celda === undefined || celda === '') return '—';
  if (columna.tipo === 'dinero') return formatearMonto(String(celda));
  if (columna.tipo === 'fecha') return formatearFecha(String(celda));
  if (columna.tipo === 'entero') return formatearCantidad(String(celda), undefined, 0);
  return textoDeCeldaDeTexto(columna.clave, String(celda));
}

const CELDA = 'px-3 py-2 align-top';
const FIJA = 'sticky left-0 z-10 bg-white dark:bg-tierra-800 print:static';
const alinear = (columna: ColumnaDeReporte): string =>
  alineaALaDerecha(columna) ? 'text-right tabular-nums whitespace-nowrap' : 'text-left';
</script>

<template>
  <div
    class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 print:overflow-visible print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <table class="w-full text-sm print:text-xs">
      <caption class="sr-only">
        {{
          nombreDeLaTabla(titulo, filas.length)
        }}
      </caption>
      <thead class="text-xs tracking-wide text-tierra-500 uppercase dark:text-tierra-300">
        <tr class="border-b border-tierra-100 dark:border-tierra-700">
          <th
            v-for="(columna, indice) in visibles"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 font-medium"
            :class="[alinear(columna), indice === 0 ? FIJA : '']"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="(fila, numero) in filas" :key="numero">
          <template v-for="(columna, indice) in visibles" :key="columna.clave">
            <th v-if="indice === 0" scope="row" class="font-medium" :class="[CELDA, FIJA, alinear(columna)]">
              {{ texto(columna, fila[columna.clave]) }}
            </th>
            <td v-else :class="[CELDA, alinear(columna)]">{{ texto(columna, fila[columna.clave]) }}</td>
          </template>
        </tr>
      </tbody>
      <tfoot v-if="totales" class="border-t-2 border-tierra-300 font-semibold dark:border-tierra-600">
        <tr>
          <th scope="row" class="px-3 py-2 text-left" :class="FIJA">Totales ({{ filas.length }})</th>
          <td v-for="columna in visibles.slice(1)" :key="columna.clave" :class="[CELDA, alinear(columna)]">
            {{ columna.clave in totales ? texto(columna, totales[columna.clave]) : '' }}
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
