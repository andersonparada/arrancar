<script setup lang="ts">
import { computed } from 'vue';
import { formatearCelda, esColumnaNumerica } from '../../composables/reportes/formato-de-celda';
import type { FilaDeVista, SeccionDeVista } from '../../composables/reportes/vista-de-reporte';

/**
 * Una tabla del reporte. En pantallas anchas y en papel es una tabla; en el celular cada fila es una tarjeta (la
 * primera columna es el título y las demás, pares etiqueta y valor) para no desplazar la página de lado.
 */
const props = defineProps<{ seccion: SeccionDeVista; titulo: string }>();

const esTotal = (fila: FilaDeVista): boolean => fila.tono === 'total' || fila.tono === 'subtotal';
const clasesDeFila = (fila: FilaDeVista): string => {
  if (fila.tono === 'alerta') return 'bg-amber-50 dark:bg-amber-950/30';
  return esTotal(fila) ? 'bg-tierra-50 font-semibold dark:bg-tierra-800' : '';
};
const principal = computed(() => props.seccion.columnas[0]);
const resto = computed(() => props.seccion.columnas.slice(1));
const vacia = (valor: unknown): boolean => valor === null || valor === undefined || valor === '';
</script>

<template>
  <section :aria-label="seccion.titulo ?? titulo" class="space-y-2 break-inside-avoid">
    <h2 v-if="seccion.titulo" class="text-sm font-semibold text-tierra-800 dark:text-tierra-100">
      {{ seccion.titulo }}
    </h2>
    <p
      v-if="!seccion.filas.length"
      class="rounded-xl bg-tierra-50 px-3 py-3 text-sm text-tierra-600 dark:bg-tierra-800/60 dark:text-tierra-300"
    >
      {{ seccion.vacio }}
    </p>
    <template v-else>
      <div
        class="hidden max-w-full overflow-x-auto rounded-2xl bg-white ring-1 ring-tierra-200/70 sm:block dark:bg-tierra-800/60 dark:ring-tierra-700 print:block print:overflow-visible print:ring-0"
      >
        <table class="min-w-full text-sm print:text-xs">
          <caption class="sr-only">
            {{
              seccion.titulo ?? titulo
            }}
          </caption>
          <thead class="bg-tierra-50 text-left text-xs text-tierra-600 dark:bg-tierra-800 dark:text-tierra-300">
            <tr>
              <th
                v-for="columna in seccion.columnas"
                :key="columna.clave"
                scope="col"
                class="px-3 py-2 font-medium"
                :class="{ 'text-right': esColumnaNumerica(columna.tipo) }"
              >
                {{ columna.titulo }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-tierra-100 dark:divide-tierra-700">
            <tr v-for="(fila, posicion) in seccion.filas" :key="posicion" :class="clasesDeFila(fila)">
              <td
                v-for="columna in seccion.columnas"
                :key="columna.clave"
                class="px-3 py-2 align-top"
                :class="esColumnaNumerica(columna.tipo) ? 'text-right tabular-nums' : ''"
              >
                {{ formatearCelda(fila.celdas[columna.clave], columna.tipo, esTotal(fila)) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul class="space-y-2 sm:hidden print:hidden">
        <li
          v-for="(fila, posicion) in seccion.filas"
          :key="posicion"
          class="rounded-xl p-3 ring-1 ring-tierra-200/70 dark:ring-tierra-700"
          :class="clasesDeFila(fila) || 'bg-white dark:bg-tierra-800/60'"
        >
          <p v-if="principal && !vacia(fila.celdas[principal.clave])" class="mb-1 break-words font-medium">
            {{ formatearCelda(fila.celdas[principal.clave], principal.tipo, esTotal(fila)) }}
          </p>
          <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
            <template v-for="columna in resto" :key="columna.clave">
              <template v-if="!vacia(fila.celdas[columna.clave])">
                <dt class="text-tierra-500 dark:text-tierra-300">{{ columna.titulo }}</dt>
                <dd class="break-words" :class="esColumnaNumerica(columna.tipo) ? 'text-right tabular-nums' : ''">
                  {{ formatearCelda(fila.celdas[columna.clave], columna.tipo, esTotal(fila)) }}
                </dd>
              </template>
            </template>
          </dl>
        </li>
      </ul>
    </template>
  </section>
</template>
