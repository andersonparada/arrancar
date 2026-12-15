<script setup lang="ts">
import { computed } from 'vue';
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import { agruparColumnas, montoDeCelda } from '../../composables/reporte-de-planilla/edicion-de-reporte-de-planilla';
import type { ReporteDePlanilla } from '../../servicios/reporte-de-planilla.api';

/**
 * Una fila por recibo y un concepto por columna, con la fila de totales al pie. En el celular la tabla se desliza
 * dentro de su tarjeta (la página no se mueve) y la columna del trabajador se queda fija para no perder de quién es
 * cada cifra.
 */
const props = defineProps<{ reporte: ReporteDePlanilla }>();
const grupos = computed(() => agruparColumnas(props.reporte.columnas));
const conAportes = computed(() => props.reporte.columnas.some((c) => c.tipo === 'aporte_patronal'));
const conProvisiones = computed(() => props.reporte.columnas.some((c) => c.tipo === 'provision'));
const monto = (valor: string | null): string => (valor === null ? '—' : formatearMonto(valor));

const CELDA = 'px-3 py-2 text-right tabular-nums whitespace-nowrap';
const FIJA = 'sticky left-0 z-10 bg-white dark:bg-tierra-800 print:static';
</script>

<template>
  <div
    class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 print:overflow-visible print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <table class="w-full text-left text-sm print:text-xs">
      <caption class="sr-only">
        Planilla del período: un recibo por fila y un concepto por columna
      </caption>
      <thead class="text-xs tracking-wide text-tierra-500 uppercase dark:text-tierra-300">
        <tr class="border-b border-tierra-100 dark:border-tierra-700">
          <th scope="col" rowspan="2" class="px-3 py-2 font-medium" :class="FIJA">Trabajador</th>
          <th scope="col" rowspan="2" class="px-3 py-2 text-right font-medium">Días</th>
          <th
            v-for="grupo in grupos"
            :key="grupo.tipo"
            scope="colgroup"
            :colspan="grupo.columnas.length"
            class="border-l border-tierra-100 px-3 py-2 text-center font-medium dark:border-tierra-700"
          >
            {{ grupo.titulo }}
          </th>
          <th
            scope="col"
            rowspan="2"
            class="border-l border-tierra-100 px-3 py-2 text-right font-medium dark:border-tierra-700"
          >
            Devengado
          </th>
          <th scope="col" rowspan="2" class="px-3 py-2 text-right font-medium">Descuentos</th>
          <th scope="col" rowspan="2" class="px-3 py-2 text-right font-medium">Neto</th>
        </tr>
        <tr class="border-b border-tierra-100 dark:border-tierra-700">
          <template v-for="grupo in grupos" :key="grupo.tipo">
            <th
              v-for="columna in grupo.columnas"
              :key="columna.conceptoId"
              scope="col"
              class="px-3 py-2 text-right font-medium"
              :title="columna.codigo"
            >
              {{ columna.nombre }}
            </th>
          </template>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="fila in reporte.filas" :key="fila.reciboId">
          <th scope="row" class="px-3 py-2 font-normal" :class="FIJA">
            <span class="block font-medium">{{ fila.nombreDelTrabajador }}</span>
            <span class="text-xs text-tierra-500 dark:text-tierra-300"
              >{{ fila.codigoDelTrabajador }} · Recibo {{ fila.numero }}</span
            >
          </th>
          <td :class="CELDA">{{ formatearCantidad(fila.diasPagados) }}</td>
          <template v-for="grupo in grupos" :key="grupo.tipo">
            <td v-for="columna in grupo.columnas" :key="columna.conceptoId" :class="CELDA">
              {{ monto(montoDeCelda(fila.montos, columna.conceptoId)) }}
            </td>
          </template>
          <td :class="CELDA">{{ formatearMonto(fila.devengado) }}</td>
          <td :class="CELDA">{{ formatearMonto(fila.descuentos) }}</td>
          <td :class="[CELDA, 'font-semibold']">{{ formatearMonto(fila.neto) }}</td>
        </tr>
      </tbody>
      <tfoot class="border-t-2 border-tierra-300 font-semibold dark:border-tierra-600">
        <tr>
          <th scope="row" class="px-3 py-2" :class="FIJA">Totales ({{ reporte.filas.length }})</th>
          <td />
          <template v-for="grupo in grupos" :key="grupo.tipo">
            <td v-for="columna in grupo.columnas" :key="columna.conceptoId" :class="CELDA">
              {{ monto(montoDeCelda(reporte.totales.montos, columna.conceptoId)) }}
            </td>
          </template>
          <td :class="CELDA">{{ formatearMonto(reporte.totales.devengado) }}</td>
          <td :class="CELDA">{{ formatearMonto(reporte.totales.descuentos) }}</td>
          <td :class="CELDA">{{ formatearMonto(reporte.totales.neto) }}</td>
        </tr>
      </tfoot>
    </table>
    <p v-if="conAportes || conProvisiones" class="px-3 py-2 text-xs text-tierra-500 dark:text-tierra-300">
      Los aportes de la empresa y las provisiones no se descuentan al trabajador: no están en su neto.
    </p>
  </div>
</template>
