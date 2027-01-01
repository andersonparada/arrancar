<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  anotadoAlPrincipio,
  antesYDespues,
  cambioDePeso,
  resumenDeCambio,
} from '../../composables/correcciones/textos-de-correccion';
import type { RenglonDeCorreccion } from '../../servicios/correcciones.api';

/** Antes y después de cada producto; el dinero llega solo a quien puede ver costos. */
const props = defineProps<{ renglones: RenglonDeCorreccion[] }>();
const cambiados = computed(() => props.renglones.filter(cambioDePeso));
const soloDeCosto = computed(() => props.renglones.filter((r) => !cambioDePeso(r) && r.costoNuevo !== r.costoAnterior));
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">Qué cambia</h2>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="renglon in cambiados" :key="renglon.articuloId" class="py-2 text-sm">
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
    <div v-if="soloDeCosto.length" class="mt-2 text-sm">
      <p class="font-medium">Mismo peso, otro costo</p>
      <p v-for="renglon in soloDeCosto" :key="renglon.articuloId" class="text-tierra-600 dark:text-tierra-300">
        {{ renglon.nombre }}: {{ formatearMonto(renglon.costoAnterior!) }} → {{ formatearMonto(renglon.costoNuevo!) }}
      </p>
    </div>
    <p class="mt-2 text-xs text-tierra-500">El costo total del lote no cambia: se reparte con los pesos correctos.</p>
  </TarjetaBase>
</template>
