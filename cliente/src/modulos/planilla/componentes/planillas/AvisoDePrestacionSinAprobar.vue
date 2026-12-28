<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { esDePrestacionAnual } from '../../composables/planillas/detalles-de-planilla';
import type { Planilla } from '../../servicios/planillas.api';

/** Una de Bono 14 sin aprobar detiene el finiquito de sus personas: se dice donde se aprueba o se descarta. */
defineProps<{ planilla: Planilla }>();
</script>

<template>
  <p
    v-if="esDePrestacionAnual(planilla.tipo) && (planilla.estado === 'borrador' || planilla.estado === 'calculada')"
    class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
    role="status"
  >
    Mientras no la apruebe o la descarte, el finiquito de estas personas no se puede calcular.
    <RouterLink :to="{ name: 'planilla.bono-14' }" class="font-medium underline">Ver el Bono 14</RouterLink>
  </p>
</template>
