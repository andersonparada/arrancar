<script setup lang="ts">
import { formatearFecha, formatearTipoDeCambio } from '@/modulos/core/utilidades/formato';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { convencionDeLaFila } from '../../composables/tipos-de-cambio/convencion-de-tipos';
import type { FilaDeTipoDeCambio } from '../../servicios/tipos-de-cambio.api';

/** Un día por fila: en celular, tarjetas; desde `sm`, tabla. El origen dice si vino del Banguat o de soporte. */
defineProps<{ filas: FilaDeTipoDeCambio[] }>();

const origenDe = (fila: FilaDeTipoDeCambio): string => (fila.origen === 'banguat' ? 'Banguat' : 'Ingreso manual');
</script>

<template>
  <div>
    <ul class="space-y-2 sm:hidden print:hidden">
      <li
        v-for="fila in filas"
        :key="fila.fecha"
        class="rounded-xl bg-white p-3 ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="font-medium">{{ formatearFecha(fila.fecha) }}</span>
          <span class="text-lg font-semibold tabular-nums">Q {{ formatearTipoDeCambio(fila.referencia) }}</span>
        </div>
        <div class="mt-1 flex items-center justify-between gap-2 text-sm text-tierra-600 dark:text-tierra-300">
          <span>Compra {{ formatearTipoDeCambio(fila.compra) }} · Venta {{ formatearTipoDeCambio(fila.venta) }}</span>
          <InsigniaBase :tono="fila.origen === 'banguat' ? 'campo' : 'trigo'">{{ origenDe(fila) }}</InsigniaBase>
        </div>
        <p v-if="convencionDeLaFila(fila)" class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">
          Compra y Venta publicadas: {{ convencionDeLaFila(fila) }}
        </p>
      </li>
    </ul>

    <div
      class="hidden overflow-x-auto rounded-xl ring-1 ring-tierra-200 sm:block print:block print:ring-0 dark:ring-tierra-700"
    >
      <table class="w-full text-sm">
        <caption class="sr-only">
          Tipos de cambio por día
        </caption>
        <thead class="bg-tierra-100 text-left text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200">
          <tr>
            <th scope="col" class="px-3 py-2 font-medium">Fecha</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">Quetzales por unidad</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">Compra publicada</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">Venta publicada</th>
            <th scope="col" class="px-3 py-2 font-medium">Convención de Compra y Venta</th>
            <th scope="col" class="px-3 py-2 font-medium">Origen</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-tierra-200 dark:divide-tierra-700">
          <tr v-for="fila in filas" :key="fila.fecha">
            <td class="px-3 py-2">{{ formatearFecha(fila.fecha) }}</td>
            <td class="px-3 py-2 text-right font-semibold tabular-nums">
              {{ formatearTipoDeCambio(fila.referencia) }}
            </td>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearTipoDeCambio(fila.compra) }}</td>
            <td class="px-3 py-2 text-right tabular-nums">{{ formatearTipoDeCambio(fila.venta) }}</td>
            <td class="px-3 py-2">{{ convencionDeLaFila(fila) }}</td>
            <td class="px-3 py-2">{{ origenDe(fila) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
