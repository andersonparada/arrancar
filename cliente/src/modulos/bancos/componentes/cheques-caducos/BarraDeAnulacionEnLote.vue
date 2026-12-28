<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoPorMoneda } from '../../composables/cheques-caducos/texto-por-moneda';
import {
  MAXIMO_POR_ANULACION,
  type MontoDeUnaMoneda,
} from '../../composables/cheques-caducos/seleccion-de-cheques-caducos';

/** Barra fija abajo mientras haya cheques seleccionados: cuántos son, cuánto suman y el botón de anular. */
defineProps<{ cantidad: number; monto: string; porMoneda: MontoDeUnaMoneda[] }>();
const emit = defineEmits<{ anular: []; limpiar: [] }>();
</script>

<template>
  <div
    v-if="cantidad > 0"
    role="region"
    aria-label="Cheques seleccionados"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-tierra-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg print:hidden dark:border-tierra-700 dark:bg-tierra-900"
  >
    <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
      <div class="text-sm">
        <p class="font-semibold">
          {{ cantidad }} {{ cantidad === 1 ? 'cheque' : 'cheques' }} · {{ formatearMonto(monto) }}
        </p>
        <p v-if="porMoneda.length > 1 || porMoneda[0]?.moneda !== 'GTQ'" class="text-xs text-tierra-600">
          En quetzales al tipo de cada cheque. Por moneda: {{ textoPorMoneda(porMoneda) }}
        </p>
        <p v-if="cantidad >= MAXIMO_POR_ANULACION" class="text-xs" role="status">
          Se anulan hasta {{ MAXIMO_POR_ANULACION }} por vez: anule estos y luego marque los demás.
        </p>
      </div>
      <div class="flex gap-2">
        <BotonBase variante="fantasma" @click="emit('limpiar')">Quitar selección</BotonBase>
        <BotonBase variante="peligro" @click="emit('anular')">Anular seleccionados</BotonBase>
      </div>
    </div>
  </div>
</template>
