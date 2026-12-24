<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { computed } from 'vue';
import { resumenDeCambios, type CambioLegible } from '../../composables/solicitudes/cambios-de-controles';

/** El último cambio de cada control de las aprobaciones; se muestra abierto si alguno quedó desactivado. */
const props = defineProps<{ cambios: CambioLegible[] }>();
const hayDesactivados = computed(() => props.cambios.some((cambio) => cambio.desactivado));
</script>

<template>
  <DetallePlegable
    v-if="cambios.length"
    :abrir="hayDesactivados"
    class="mb-4 min-w-0 rounded-xl border p-3 text-sm break-words"
    :class="
      hayDesactivados
        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200'
        : 'border-tierra-200 text-tierra-700 dark:border-tierra-700 dark:text-tierra-200'
    "
  >
    <summary
      class="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
    >
      {{ resumenDeCambios(cambios) }}
    </summary>
    <ul class="mt-3 space-y-3" aria-label="Último cambio de cada control de aprobación">
      <li v-for="cambio in cambios" :key="cambio.clave">
        <p class="font-medium">{{ cambio.nombre }}: {{ cambio.ahora }}</p>
        <p>Antes: {{ cambio.antes }}</p>
        <p>Motivo: {{ cambio.motivo }}</p>
        <p class="text-xs opacity-80">{{ cambio.quien }}</p>
      </li>
    </ul>
  </DetallePlegable>
</template>
