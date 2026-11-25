<script setup lang="ts">
import { esCifra, formatearCelda } from '../../composables/reportes/formato-de-celda';
import type { ColumnaDeReporte, SeccionDeReporte } from '../../composables/reportes/tipos-de-reporte';

/** Una tabla del reporte; en el celular se desliza dentro de su tarjeta, sin mover la página. */
const props = defineProps<{ seccion: SeccionDeReporte; titulo: string }>();

const valorDe = (fila: object, columna: ColumnaDeReporte): unknown => (fila as Record<string, unknown>)[columna.clave];
const celda = (fila: object, columna: ColumnaDeReporte): string => formatearCelda(valorDe(fila, columna), columna.tipo);
const pieDe = (columna: ColumnaDeReporte): string =>
  valorDe(props.seccion.pie ?? {}, columna) === undefined ? '' : celda(props.seccion.pie ?? {}, columna);
const resaltada = (indice: number): boolean => props.seccion.resaltadas?.includes(indice) ?? false;
const alineacion = (columna: ColumnaDeReporte): string => (esCifra(columna.tipo) ? 'text-right' : 'text-left');
</script>

<template>
  <section class="space-y-2 break-inside-avoid-page" :aria-label="seccion.titulo ?? titulo">
    <h2 v-if="seccion.titulo" class="text-base font-semibold">{{ seccion.titulo }}</h2>
    <div
      class="overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 print:overflow-visible print:shadow-none print:ring-0 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <table class="w-full text-sm print:text-xs">
        <caption class="sr-only">
          {{
            seccion.titulo ?? titulo
          }}
        </caption>
        <thead
          class="border-b border-tierra-100 text-xs tracking-wide text-tierra-500 uppercase dark:border-tierra-700 dark:text-tierra-300"
        >
          <tr>
            <th
              v-for="columna in seccion.columnas"
              :key="columna.clave"
              scope="col"
              class="px-3 py-3 font-medium"
              :class="alineacion(columna)"
            >
              {{ columna.texto }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
          <tr
            v-for="(fila, indice) in seccion.filas"
            :key="indice"
            :class="resaltada(indice) ? 'bg-trigo-300/30 dark:bg-trigo-500/15 print:font-semibold' : ''"
          >
            <td
              v-for="(columna, posicion) in seccion.columnas"
              :key="columna.clave"
              class="px-3 py-2.5"
              :class="[alineacion(columna), esCifra(columna.tipo) ? 'whitespace-nowrap tabular-nums' : '']"
            >
              <span v-if="resaltada(indice) && posicion === 0" class="sr-only">Pasa del aviso: </span
              >{{ celda(fila, columna) }}
            </td>
          </tr>
        </tbody>
        <tfoot v-if="seccion.pie" class="border-t-2 border-tierra-200 font-semibold dark:border-tierra-600">
          <tr>
            <td
              v-for="columna in seccion.columnas"
              :key="columna.clave"
              class="px-3 py-2.5"
              :class="[alineacion(columna), esCifra(columna.tipo) ? 'whitespace-nowrap tabular-nums' : '']"
            >
              {{ pieDe(columna) }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
</template>
