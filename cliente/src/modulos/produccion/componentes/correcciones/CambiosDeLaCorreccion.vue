<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  anotadoAlPrincipio,
  antesYDespues,
  resumenDeCambio,
} from '../../composables/correcciones/textos-de-correccion';
import type { RenglonDeCorreccion } from '../../servicios/correcciones.api';

/** Antes y después de cada producto; el dinero llega solo a quien puede ver costos. */
defineProps<{ renglones: RenglonDeCorreccion[] }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">Qué cambia</h2>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="renglon in renglones" :key="renglon.articuloId" class="py-2 text-sm">
        <p class="font-medium break-words">{{ resumenDeCambio(renglon) }}</p>
        <p>{{ antesYDespues(renglon) }}</p>
        <p v-if="anotadoAlPrincipio(renglon)" class="text-tierra-600 dark:text-tierra-300">
          {{ anotadoAlPrincipio(renglon) }}
        </p>
        <p v-if="renglon.costoAnterior && renglon.costoNuevo" class="text-tierra-600 dark:text-tierra-300">
          Costo de lo que dio este producto: {{ formatearMonto(renglon.costoAnterior) }} →
          {{ formatearMonto(renglon.costoNuevo) }}
        </p>
      </li>
    </ul>
    <p class="mt-2 text-xs text-tierra-500">El costo total del lote no cambia: se reparte con los pesos correctos.</p>
  </TarjetaBase>
</template>
