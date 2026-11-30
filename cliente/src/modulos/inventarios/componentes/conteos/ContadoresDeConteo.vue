<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { porcentajeContado, textoDeAvance } from '../../composables/conteos/lineas-de-conteo';
import type { ResumenDeConteo } from '../../servicios/conteos.api';

/** Esperados, contadas y pendientes del conteo, con una barra de avance. */
const props = defineProps<{ resumen: ResumenDeConteo }>();
const porcentaje = computed(() => porcentajeContado(props.resumen));
const cifras = computed(() => [
  { etiqueta: 'Esperados', valor: props.resumen.esperados },
  { etiqueta: 'Contados', valor: props.resumen.contados },
  { etiqueta: 'Pendientes', valor: props.resumen.pendientes },
]);
</script>

<template>
  <TarjetaBase class="space-y-3">
    <dl class="grid grid-cols-3 gap-2 text-center">
      <div v-for="cifra in cifras" :key="cifra.etiqueta">
        <dt class="text-xs text-tierra-500">{{ cifra.etiqueta }}</dt>
        <dd class="text-2xl font-semibold tabular-nums">{{ cifra.valor }}</dd>
      </div>
    </dl>
    <div
      role="progressbar"
      :aria-valuenow="porcentaje"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="textoDeAvance({ resumen })"
      class="h-2 overflow-hidden rounded-full bg-tierra-100 dark:bg-tierra-700"
    >
      <div class="h-full rounded-full bg-campo-600 transition-all" :style="{ width: `${porcentaje}%` }" />
    </div>
  </TarjetaBase>
</template>
