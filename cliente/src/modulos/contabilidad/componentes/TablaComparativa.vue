<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { RenglonDeEstado } from '../servicios/estados.api';

/** Un estado con dos columnas de importes (el período y el mismo período del año anterior). Solo muestra lo que armó el servidor. */
defineProps<{ titulo: string; filas: RenglonDeEstado[]; columnaActual: string; columnaAnterior: string }>();

const importe = (texto: string | null) => (texto === null ? '' : formatearMonto(texto));

const clasesDeFila = {
  titulo: 'bg-tierra-50 font-semibold dark:bg-tierra-800/60 print:bg-transparent',
  rubro: '',
  total: 'border-t-2 border-tierra-400 font-semibold',
};
</script>

<template>
  <div
    class="overflow-x-auto rounded-xl ring-1 ring-tierra-200/70 dark:ring-tierra-700 print:overflow-visible print:ring-0"
  >
    <table class="w-full text-sm">
      <caption class="sr-only">
        {{
          titulo
        }}
      </caption>
      <thead>
        <tr class="text-left text-xs text-tierra-600 dark:text-tierra-300 print:text-black">
          <th scope="col" class="px-3 py-2 font-medium">Concepto</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">{{ columnaActual }}</th>
          <th scope="col" class="px-3 py-2 text-right font-medium">{{ columnaAnterior }}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-tierra-100 dark:divide-tierra-800 print:divide-tierra-300">
        <tr v-for="fila in filas" :key="fila.clave" :class="clasesDeFila[fila.tipo]">
          <th scope="row" class="px-3 py-2 text-left" :class="fila.tipo === 'rubro' ? 'pl-6 font-normal' : ''">
            {{ fila.nombre }}
          </th>
          <td class="px-3 py-2 text-right tabular-nums">{{ importe(fila.actual) }}</td>
          <td class="px-3 py-2 text-right tabular-nums text-tierra-600 dark:text-tierra-300 print:text-black">
            {{ importe(fila.anterior) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
