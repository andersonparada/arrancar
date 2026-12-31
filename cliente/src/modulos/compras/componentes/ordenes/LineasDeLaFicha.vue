<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidadDeLinea } from '../../composables/ordenes/detalles-de-orden';
import type { LineaDeOrden } from '../../servicios/ordenes.api';

defineProps<{ lineas: LineaDeOrden[]; moneda: string }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="text-sm font-medium">Lo que se pidió</h2>
    <ul class="mt-2 divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="linea in lineas" :key="linea.numero" class="flex items-start justify-between gap-3 py-2">
        <div class="min-w-0">
          <p class="font-medium wrap-break-word">{{ linea.descripcion }}</p>
          <p class="text-sm text-tierra-600 dark:text-tierra-300">
            {{ cantidadDeLinea(linea) }}
            <template v-if="linea.precioUnitario">
              a {{ formatearMonto(linea.precioUnitario, moneda) }} cada uno
            </template>
          </p>
        </div>
        <p v-if="linea.total && Number(linea.total) > 0" class="shrink-0 text-sm font-semibold">
          {{ formatearMonto(linea.total, moneda) }}
        </p>
      </li>
    </ul>
  </TarjetaBase>
</template>
