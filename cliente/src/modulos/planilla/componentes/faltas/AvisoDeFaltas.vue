<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarAvisoDeFaltas } from '../../composables/faltas/usar-aviso-de-faltas';

/** Las faltas de El día que esperan clasificación en el período de la planilla. */
const props = defineProps<{ desde: string; hasta: string; grupoDePagoId: string }>();
const { texto, puedeClasificar } = usarAvisoDeFaltas(() => props);
</script>

<template>
  <p v-if="texto" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
    {{ texto }}
    <RouterLink
      v-if="puedeClasificar"
      :to="{ name: 'planilla.faltas' }"
      class="font-medium text-campo-700 underline dark:text-campo-300"
    >
      Clasificarlas
    </RouterLink>
  </p>
</template>
