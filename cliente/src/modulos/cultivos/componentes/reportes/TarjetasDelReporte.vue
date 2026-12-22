<script setup lang="ts">
import type { FilaDeVista } from '../../composables/reportes/vista-de-reporte';
import type { ColumnaDeReporte } from '../../servicios/reportes.api';
import CeldaDelReporte from './CeldaDelReporte.vue';

/**
 * La tabla en el celular: una tarjeta por fila (la primera columna es su título). Las celdas vacías se muestran con
 * raya, para que se sepa que la cifra no se calculó; en los totales solo sale lo que se suma.
 */
defineProps<{ titulo: string; columnas: ColumnaDeReporte[]; filas: FilaDeVista[] }>();

const esSuma = (fila: FilaDeVista): boolean => fila.tono === 'total' || fila.tono === 'subtotal';
const visibles = (fila: FilaDeVista, columnas: ColumnaDeReporte[]): ColumnaDeReporte[] =>
  columnas.slice(1).filter((columna) => !esSuma(fila) || (fila.celdas[columna.clave] ?? null) !== null);
</script>

<template>
  <ul class="space-y-2 sm:hidden print:hidden" :aria-label="titulo">
    <li
      v-for="(fila, numero) in filas"
      :key="numero"
      class="rounded-xl p-3 ring-1 ring-tierra-200/70 dark:ring-tierra-700"
      :class="{
        'bg-white dark:bg-tierra-800/60': fila.tono === 'normal',
        'bg-amber-50 dark:bg-amber-950/40': fila.tono === 'aviso',
        'bg-tierra-100 dark:bg-tierra-700': esSuma(fila),
      }"
    >
      <p class="mb-1 font-semibold break-words">
        <template v-if="fila.rotulo">{{ fila.rotulo }}</template>
        <CeldaDelReporte v-else-if="columnas[0]" :columna="columnas[0]" :celda="fila.celdas[columnas[0].clave]" />
      </p>
      <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <template v-for="columna in visibles(fila, columnas)" :key="columna.clave">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ columna.titulo }}</dt>
          <dd class="text-right break-words tabular-nums">
            <CeldaDelReporte :columna="columna" :celda="fila.celdas[columna.clave]" />
          </dd>
        </template>
      </dl>
    </li>
  </ul>
</template>
