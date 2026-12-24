<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { COLUMNA_FIJA } from '@/modulos/core/componentes/columna-fija';
import TablaDesplazable from '@/modulos/core/componentes/TablaDesplazable.vue';
import { formatearFecha, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import {
  campoDelTotal,
  esNegativo,
  filaResta,
  montoDe,
  nombreDelTipoDte,
  repartoDeColumnas,
  totalDe,
} from '../../composables/libro/datos-del-libro';
import { etiquetaDePeriodo } from '../../composables/documentos/filtros-de-documentos';
import type { FilaDelLibro, LibroDelPeriodo } from '../../servicios/libro.api';
import { AYUDA_DE_LAS_FILAS } from '../../textos-del-libro';

const props = defineProps<{ libro: LibroDelPeriodo }>();

/** «octubre de 2026», no el `AAAA-MM` que manda el servidor. */
const periodoLegible = computed(() => etiquetaDePeriodo(props.libro.periodo));
const reparto = computed(() => repartoDeColumnas(props.libro));
const total = computed(() => campoDelTotal(props.libro.columnas));

const textoDe = (fila: FilaDelLibro, campo: string): string =>
  campo === 'fecha' ? formatearFecha(fila.fecha) : formatearTexto(fila[campo as 'nit' | 'nombre' | 'serie'] ?? null);
const clasesDeFila = (fila: FilaDelLibro) => ({
  'text-red-700 dark:text-red-400': filaResta(fila),
  'text-tierra-500 italic dark:text-tierra-400': fila.anulado,
  'bg-tierra-50/70 dark:bg-tierra-800/80': fila.esAnexo,
});
</script>

<template>
  <TablaDesplazable :etiqueta="`Libro de ventas de ${periodoLegible}`">
    <table class="w-full min-w-max border-collapse text-sm">
      <caption class="sr-only">
        Ventas del período
        {{
          periodoLegible
        }}.
        {{
          AYUDA_DE_LAS_FILAS
        }}
      </caption>
      <thead class="bg-tierra-100 text-left text-xs uppercase text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200">
        <tr>
          <th
            v-for="columna in libro.columnas"
            :key="columna.campo"
            scope="col"
            class="px-3 py-2 font-semibold"
            :class="[columna.esTexto ? '' : 'text-right', columna.campo === total ? COLUMNA_FIJA.cabeza : '']"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="fila in libro.filas" :key="fila.documentoId" :class="clasesDeFila(fila)">
          <template v-for="columna in libro.columnas" :key="columna.campo">
            <td
              v-if="!columna.esTexto"
              class="px-3 py-2 text-right tabular-nums"
              :class="columna.campo === total ? COLUMNA_FIJA.cuerpo : ''"
            >
              {{ formatearMonto(montoDe(fila, columna.campo)) }}
            </td>
            <td v-else-if="columna.campo === 'numeroDeFila'" class="px-3 py-2 tabular-nums">
              {{ fila.numeroDeFila }}
            </td>
            <td v-else-if="columna.campo === 'tipoDte'" class="px-3 py-2">
              <abbr :title="nombreDelTipoDte(fila.tipoDte)" class="no-underline">{{ fila.tipoDte ?? '—' }}</abbr>
            </td>
            <td v-else-if="columna.campo === 'numero'" class="whitespace-nowrap px-3 py-2">
              <RouterLink
                :to="{ name: 'libro-de-ventas.documentos.ficha', params: { documentoId: fila.documentoId } }"
                class="font-medium underline underline-offset-2 hover:text-campo-700 dark:hover:text-campo-300"
                :aria-label="`Ver el documento ${fila.numero}`"
              >
                {{ fila.numero }}
              </RouterLink>
            </td>
            <td v-else class="px-3 py-2" :class="columna.campo === 'nombre' ? 'min-w-48' : 'whitespace-nowrap'">
              {{ textoDe(fila, columna.campo) }}
              <span
                v-if="columna.campo === 'nombre' && fila.documentoQueModifica"
                class="block text-xs text-tierra-500"
              >
                Corrige: {{ fila.documentoQueModifica }}
              </span>
            </td>
          </template>
        </tr>
      </tbody>
      <tfoot class="border-t-2 border-tierra-300 bg-tierra-50 font-semibold dark:border-tierra-600 dark:bg-tierra-800">
        <tr>
          <th scope="row" :colspan="reparto.cantidadDeTexto" class="px-3 py-2 text-left">
            Totales del período ({{ libro.filas.length }} {{ libro.filas.length === 1 ? 'fila' : 'filas' }})
          </th>
          <td
            v-for="columna in reparto.dinero"
            :key="columna.campo"
            class="px-3 py-2 text-right tabular-nums"
            :class="[
              esNegativo(totalDe(libro.resumen, columna.campo)) ? 'text-red-700 dark:text-red-400' : '',
              columna.campo === total ? COLUMNA_FIJA.pie : '',
            ]"
          >
            {{ formatearMonto(totalDe(libro.resumen, columna.campo)) }}
          </td>
        </tr>
      </tfoot>
    </table>
  </TablaDesplazable>
  <p class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_LAS_FILAS }}</p>
</template>
