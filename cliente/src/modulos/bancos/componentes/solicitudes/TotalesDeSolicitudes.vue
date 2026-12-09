<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRE_DE_ESTADO } from '../../composables/solicitudes/detalles-de-solicitud';
import type { TotalDeSolicitudesPorEstado } from '../../servicios/reporte-de-solicitudes.api';

/** Cuántas solicitudes hay por estado y cuánto suman. */
defineProps<{ totales: TotalDeSolicitudesPorEstado[] }>();
</script>

<template>
  <ul class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Totales por estado">
    <li
      v-for="total in totales"
      :key="total.estado"
      class="rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <p class="text-xs tracking-wide text-tierra-500 uppercase dark:text-tierra-300">
        {{ NOMBRE_DE_ESTADO[total.estado] }}
      </p>
      <p class="mt-1 text-lg font-semibold">{{ total.cantidad }}</p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ formatearMonto(total.monto) }}</p>
    </li>
  </ul>
</template>
