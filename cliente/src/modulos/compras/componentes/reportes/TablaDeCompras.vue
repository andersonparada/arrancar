<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { esNumerica, tarjetasDe, textoDeCelda } from '../../composables/reportes/opciones-de-reporte';
import type { ReporteDeCompras } from '../../servicios/reportes.api';

/** El reporte como tabla (pantallas anchas y papel) y como tarjetas (celular). */
const props = defineProps<{ reporte: ReporteDeCompras }>();
const tarjetas = computed(() => tarjetasDe(props.reporte));
</script>

<template>
  <ul class="grid gap-2 sm:hidden print:hidden">
    <li v-for="(tarjeta, i) in tarjetas" :key="i">
      <TarjetaBase>
        <p class="font-medium">{{ tarjeta.titulo }}</p>
        <p class="text-sm">{{ tarjeta.detalle }}</p>
        <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          <div v-for="dato in tarjeta.datos" :key="dato.titulo" class="min-w-0">
            <dt class="text-xs text-tierra-500">{{ dato.titulo }}</dt>
            <dd class="break-words tabular-nums">{{ dato.valor }}</dd>
          </div>
        </dl>
      </TarjetaBase>
    </li>
  </ul>
  <div
    class="hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 sm:block dark:bg-tierra-800/60 dark:ring-tierra-700 print:block print:overflow-visible print:ring-0"
  >
    <table class="min-w-full text-sm print:text-xs">
      <caption class="sr-only">
        {{
          reporte.titulo
        }}
      </caption>
      <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
        <tr>
          <th
            v-for="columna in reporte.columnas"
            :key="columna.titulo"
            scope="col"
            class="px-3 py-2 font-medium print:px-1"
            :class="{ 'text-right': esNumerica(columna) }"
          >
            {{ columna.titulo }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <tr v-for="(fila, i) in reporte.filas" :key="i">
          <td
            v-for="(columna, j) in reporte.columnas"
            :key="columna.titulo"
            class="px-3 py-2 align-top print:px-1"
            :class="esNumerica(columna) ? 'text-right tabular-nums' : ''"
          >
            {{ textoDeCelda(fila[j] ?? null, columna) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
