<script setup lang="ts">
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { FilaEntendida } from '../../composables/dibujos/tabla-de-coordenadas';

/** Cómo se entendió cada fila, para que ninguna cifra se adivine sin verla. */
defineProps<{ filas: FilaEntendida[]; volteadas: boolean }>();
</script>

<template>
  <div
    class="max-h-48 overflow-y-auto rounded-lg ring-1 ring-tierra-200 dark:ring-tierra-700"
    tabindex="0"
    role="region"
    aria-label="Cómo se entendieron las filas"
  >
    <table class="w-full text-sm tabular-nums">
      <caption class="px-3 py-1 text-left text-xs font-semibold">
        Así se entendieron
        {{
          filas.length
        }}
        puntos{{
          volteadas ? ' (con X e Y volteadas)' : ''
        }}
      </caption>
      <thead>
        <tr class="text-left text-xs text-tierra-600 dark:text-tierra-300">
          <th scope="col" class="px-3">Punto</th>
          <th scope="col" class="px-2 text-right">X (este)</th>
          <th scope="col" class="px-3 text-right">Y (norte)</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(fila, i) in filas" :key="i">
          <th scope="row" class="max-w-28 truncate px-3 text-left font-normal">{{ fila.nombre }}</th>
          <td class="px-2 text-right">{{ formatearCantidad(fila.x, undefined, 2) }}</td>
          <td class="px-3 text-right">{{ formatearCantidad(fila.y, undefined, 2) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
