<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cifrasDeLoGastado } from '../../composables/labores/costos-del-ciclo';
import type { CostosDelCiclo } from '../../servicios/labores.api';

/** Lo gastado y, si algo ya salió de la siembra, adónde fue y lo que queda. Debajo va de dónde sale el costo. */
const props = defineProps<{ costos: CostosDelCiclo }>();
const cifras = computed(() => cifrasDeLoGastado(props.costos));
</script>

<template>
  <dl v-if="cifras.length" class="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
    <div v-for="cifra in cifras" :key="cifra.nombre">
      <dt class="text-xs text-tierra-600 dark:text-tierra-300">{{ cifra.nombre }}</dt>
      <dd class="text-xl font-semibold tabular-nums">{{ formatearMonto(cifra.monto) }}</dd>
    </div>
  </dl>
  <!-- Con lo estimado arriba, lo gastado ya está dicho. -->
  <template v-else-if="!costos.manoDeObraEstimada">
    <p class="text-xs text-tierra-500">Gastado</p>
    <p class="text-2xl font-semibold tabular-nums">{{ formatearMonto(costos.costoReal) }}</p>
  </template>
  <p class="mt-3 text-xs text-tierra-500">De dónde sale</p>
</template>
