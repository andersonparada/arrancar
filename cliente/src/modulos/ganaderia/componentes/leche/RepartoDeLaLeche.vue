<script setup lang="ts">
import { computed } from 'vue';
import type { ReparticionDeLeche } from '../../composables/leche/edicion-de-ordeno';
import type { Especie } from '../../composables/especies';
import { criasQueMaman } from '../../composables/textos-por-especie';
import { usarUnidadDeLeche } from '../../composables/leche/usar-unidad-de-leche';

/**
 * Adónde fue la leche del ordeño. La merma no se escribe: es lo que falta para llegar al total, y si es negativa
 * los destinos pasan del total y se dice cuánto.
 */
const props = defineProps<{ reparto: ReparticionDeLeche; especie: Especie }>();

const { cantidad } = usarUnidadDeLeche();
const enUnidad = (centesimas: number | null): string => cantidad((centesimas ?? 0) / 100);
const pasaDelTotal = computed(() => props.reparto.merma !== null && props.reparto.merma < 0);
const filas = computed(() => [
  { nombre: 'Entregada', valor: props.reparto.entregada },
  { nombre: `A ${criasQueMaman(props.especie)}`, valor: props.reparto.aTerneros },
  { nombre: 'Consumo de la casa', valor: props.reparto.consumo },
  { nombre: 'Descartada', valor: props.reparto.descartada },
]);
</script>

<template>
  <dl class="grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800 sm:grid-cols-3">
    <div v-for="fila in filas" :key="fila.nombre">
      <dt class="text-tierra-600 dark:text-tierra-300">{{ fila.nombre }}</dt>
      <dd class="font-medium">{{ enUnidad(fila.valor) }}</dd>
    </div>
    <div role="status">
      <dt class="text-tierra-600 dark:text-tierra-300">Merma (lo que falta)</dt>
      <dd class="font-semibold" :class="pasaDelTotal ? 'text-red-700 dark:text-red-300' : ''">
        <template v-if="reparto.merma === null">—</template>
        <template v-else-if="pasaDelTotal">Se pasa por {{ enUnidad(-reparto.merma) }}</template>
        <template v-else>{{ enUnidad(reparto.merma) }}</template>
      </dd>
    </div>
  </dl>
</template>
