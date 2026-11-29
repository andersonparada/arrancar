<script setup lang="ts">
import { computed } from 'vue';
import { bloquesDeReporte, celdaVacia, esColumnaNumerica } from '../../composables/reportes/bloques-de-reporte';
import { formatearCelda } from '../../composables/reportes/formato-de-celda';
import type { ReporteDeInventarios } from '../../servicios/reportes.api';

/** El reporte como tarjetas para el celular: la primera columna es el título y las demás, pares etiqueta y valor. */
const props = defineProps<{ reporte: ReporteDeInventarios }>();
const bloques = computed(() => bloquesDeReporte(props.reporte.filas));
const principal = computed(() => props.reporte.columnas[0]);
const resto = computed(() => props.reporte.columnas.slice(1));
</script>

<template>
  <div class="space-y-4 sm:hidden print:hidden">
    <section v-for="(bloque, indice) in bloques" :key="indice" :aria-label="bloque.grupo ?? reporte.titulo">
      <h2 v-if="bloque.grupo" class="mb-2 text-sm font-semibold text-tierra-800 dark:text-tierra-100">
        {{ bloque.grupo }}
      </h2>
      <ul class="space-y-2">
        <li
          v-for="(fila, posicion) in bloque.filas"
          :key="posicion"
          class="rounded-xl p-3 ring-1"
          :class="
            fila.esTotal
              ? 'bg-tierra-50 font-semibold ring-tierra-300 dark:bg-tierra-800 dark:ring-tierra-600'
              : 'bg-white ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700'
          "
        >
          <p v-if="principal && !celdaVacia(fila.celdas[principal.clave])" class="mb-1 break-words font-medium">
            {{ formatearCelda(fila.celdas[principal.clave], principal, fila.esTotal) }}
          </p>
          <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <template v-for="columna in resto" :key="columna.clave">
              <template v-if="!(fila.esTotal && celdaVacia(fila.celdas[columna.clave]))">
                <dt class="text-tierra-500 dark:text-tierra-300">{{ columna.titulo }}</dt>
                <dd class="break-words" :class="esColumnaNumerica(columna) ? 'text-right tabular-nums' : ''">
                  {{ formatearCelda(fila.celdas[columna.clave], columna, fila.esTotal) }}
                </dd>
              </template>
            </template>
          </dl>
        </li>
      </ul>
    </section>
  </div>
</template>
