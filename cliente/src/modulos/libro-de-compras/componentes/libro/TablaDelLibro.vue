<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { COLUMNA_FIJA } from '@/modulos/core/componentes/columna-fija';
import TablaDesplazable from '@/modulos/core/componentes/TablaDesplazable.vue';
import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import {
  columnasDelLibro,
  esNegativo,
  nombreDelTipoDte,
  numeroDeDocumento,
  type ColumnaDelLibro,
} from '../../composables/libro/datos-del-libro';
import { etiquetaDePeriodo } from '../../composables/documentos/filtros-de-documentos';
import type { ColumnaDeDinero, FilaDelLibro, LibroDelPeriodo } from '../../servicios/libro.api';

const props = defineProps<{ libro: LibroDelPeriodo }>();

/** «octubre de 2026», no la fecha cruda que manda el servidor (`2026-10-01`). */
const periodoLegible = computed(() => etiquetaDePeriodo(props.libro.periodo.slice(0, 7)));
const columnas = computed(() => columnasDelLibro(props.libro.tipoDeLibro));
const columnasDeTexto = computed(() => columnas.value.filter((columna) => !columna.dinero).length);
const descripcionDeSigla = computed(() => new Map(props.libro.leyenda.map((e) => [e.sigla, e.descripcion])));

const monto = (fila: FilaDelLibro, columna: ColumnaDelLibro) => fila[columna.clave as ColumnaDeDinero];
const textoDe = (fila: FilaDelLibro, clave: string): string =>
  clave === 'fecha' ? formatearFecha(fila.fecha) : formatearTexto(fila[clave as 'nit' | 'nombre'] ?? null);
const rojo = (fila: FilaDelLibro) => (esNegativo(fila.total) ? 'text-red-700 dark:text-red-400' : '');
</script>

<template>
  <TablaDesplazable :etiqueta="`Libro de compras de ${periodoLegible}`">
    <table class="w-full min-w-max border-collapse text-sm">
      <caption class="sr-only">
        Compras del período
        {{
          periodoLegible
        }}. Las filas en rojo restan: son notas de crédito.
      </caption>
      <thead class="bg-tierra-100 text-left text-xs uppercase text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200">
        <tr>
          <th
            v-for="columna in columnas"
            :key="columna.clave"
            scope="col"
            class="px-3 py-2 font-semibold"
            :class="[columna.dinero ? 'text-right' : '', columna.clave === 'total' ? COLUMNA_FIJA.cabeza : '']"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="fila in libro.filas" :key="fila.documentoId" :class="rojo(fila)">
          <template v-for="columna in columnas" :key="columna.clave">
            <td
              v-if="columna.dinero"
              class="px-3 py-2 text-right tabular-nums"
              :class="columna.clave === 'total' ? COLUMNA_FIJA.cuerpo : ''"
            >
              {{ formatearMonto(monto(fila, columna)) }}
            </td>
            <td v-else-if="columna.clave === 'numeroDeFila'" class="px-3 py-2 tabular-nums">
              {{ fila.numeroDeFila }}
            </td>
            <td v-else-if="columna.clave === 'tipoDte'" class="px-3 py-2">
              <abbr :title="nombreDelTipoDte(fila.tipoDte)" class="no-underline">{{ fila.tipoDte ?? '—' }}</abbr>
            </td>
            <td v-else-if="columna.clave === 'documento'" class="whitespace-nowrap px-3 py-2">
              <RouterLink
                :to="{ name: 'libro-de-compras.documentos.ficha', params: { documentoId: fila.documentoId } }"
                class="font-medium underline underline-offset-2 hover:text-campo-700 dark:hover:text-campo-300"
                :aria-label="`Ver el documento ${numeroDeDocumento(fila)}`"
              >
                {{ numeroDeDocumento(fila) }}
              </RouterLink>
            </td>
            <td v-else-if="columna.clave === 'siglaDelMotivo'" class="px-3 py-2">
              <abbr
                v-if="fila.siglaDelMotivo"
                :title="descripcionDeSigla.get(fila.siglaDelMotivo)"
                class="cursor-help no-underline"
                >{{ fila.siglaDelMotivo }}</abbr
              >
            </td>
            <td v-else class="px-3 py-2" :class="columna.clave === 'nombre' ? 'min-w-48' : 'whitespace-nowrap'">
              {{ textoDe(fila, columna.clave) }}
            </td>
          </template>
        </tr>
      </tbody>
      <tfoot class="border-t-2 border-tierra-300 bg-tierra-50 font-semibold dark:border-tierra-600 dark:bg-tierra-800">
        <tr>
          <th scope="row" :colspan="columnasDeTexto" class="px-3 py-2 text-left">
            Totales del período ({{ libro.filas.length }} {{ libro.filas.length === 1 ? 'fila' : 'filas' }})
          </th>
          <td
            v-for="columna in columnas.filter((c) => c.dinero)"
            :key="columna.clave"
            class="px-3 py-2 text-right tabular-nums"
            :class="[
              esNegativo(libro.resumen.totales[columna.clave as ColumnaDeDinero])
                ? 'text-red-700 dark:text-red-400'
                : '',
              columna.clave === 'total' ? COLUMNA_FIJA.pie : '',
            ]"
          >
            {{ formatearMonto(libro.resumen.totales[columna.clave as ColumnaDeDinero]) }}
          </td>
        </tr>
      </tfoot>
    </table>
  </TablaDesplazable>
</template>
