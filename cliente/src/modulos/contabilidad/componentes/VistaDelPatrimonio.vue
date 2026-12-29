<script setup lang="ts">
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CambiosEnElPatrimonio } from '../servicios/estados.api';
import NotasDelEstado from './NotasDelEstado.vue';

/** Cada rubro del patrimonio: lo que había al empezar el ejercicio, lo que se movió y lo que hay al terminarlo. */
defineProps<{ estado: CambiosEnElPatrimonio }>();
</script>

<template>
  <div
    class="overflow-x-auto rounded-xl ring-1 ring-tierra-200/70 dark:ring-tierra-700 print:overflow-visible print:ring-0"
  >
    <table class="w-full text-sm">
      <caption class="sr-only">
        Cambios en el patrimonio del ejercicio
        {{
          estado.ejercicio
        }}
      </caption>
      <thead>
        <tr class="text-left text-xs text-tierra-600 dark:text-tierra-300 print:text-black">
          <th scope="col" class="px-3 py-2 font-medium">Rubro</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Al {{ formatearFecha(estado.desde) }}</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Variación</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">Al {{ formatearFecha(estado.hasta) }}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-800 print:divide-tierra-300">
        <tr v-for="fila in estado.filas" :key="fila.clave">
          <th scope="row" class="px-3 py-2 text-left font-normal">{{ fila.nombre }}</th>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(fila.inicial) }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(fila.variacion) }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(fila.final) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="border-t-2 border-tierra-400 font-semibold">
          <th scope="row" class="px-3 py-2 text-left">Total del patrimonio</th>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(estado.total.inicial) }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(estado.total.variacion) }}</td>
          <td class="px-3 py-2 text-right tabular-nums">{{ formatearMonto(estado.total.final) }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
  <NotasDelEstado :notas="estado.notas" />
</template>
