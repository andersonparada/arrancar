<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { avisosDeLoEstimado, desgloseDeLoEstimado, tresCifras } from '../../composables/labores/mano-de-obra-estimada';
import type { CostosDelCiclo, ManoDeObraEstimada } from '../../servicios/labores.api';

/** El costo registrado, la mano de obra que falta por confirmar y los dos juntos: tres cifras, sin mezclarlas. */
defineProps<{ costos: CostosDelCiclo; estimada: ManoDeObraEstimada }>();
</script>

<template>
  <TarjetaBase>
    <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div v-for="cifra in tresCifras(costos, estimada)" :key="cifra.nombre">
        <dt class="text-xs text-tierra-600 dark:text-tierra-300">{{ cifra.nombre }}</dt>
        <dd class="text-xl font-semibold tabular-nums">{{ cifra.valor }}</dd>
      </div>
    </dl>
    <ul
      v-if="avisosDeLoEstimado(estimada).length"
      class="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      aria-label="Lo que falta de la mano de obra"
    >
      <li v-for="aviso in avisosDeLoEstimado(estimada)" :key="aviso">{{ aviso }}</li>
    </ul>
    <details class="mt-3 text-sm">
      <summary class="cursor-pointer font-medium focus-visible:outline-2 focus-visible:outline-campo-500">
        Cómo se estima la mano de obra
      </summary>
      <dl class="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
        <div v-for="parte in desgloseDeLoEstimado(estimada)" :key="parte.nombre" class="flex justify-between gap-2">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ parte.nombre }}</dt>
          <dd class="tabular-nums">{{ parte.valor }}</dd>
        </div>
      </dl>
      <p class="mt-2 text-xs text-tierra-600 dark:text-tierra-300">
        No trae las horas extra por revisar ni el trabajo en asueto o descanso.
      </p>
    </details>
  </TarjetaBase>
</template>
