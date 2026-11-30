<script setup lang="ts">
import { computed } from 'vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { porcentajeContado, textoDeAvance } from '../../composables/inventarios/lineas-de-inventario';
import type { ConteoDeInventario } from '../../servicios/inventarios.api';

/** Esperados, contados y pendientes del inventario, con una barra de avance. */
const props = defineProps<{ conteo: ConteoDeInventario }>();
const porcentaje = computed(() => porcentajeContado(props.conteo));
const cifras = computed(() => [
  { etiqueta: 'Esperados', valor: props.conteo.esperados },
  { etiqueta: 'Contados', valor: props.conteo.esperados - props.conteo.pendientes },
  { etiqueta: 'Pendientes', valor: props.conteo.pendientes },
  { etiqueta: 'No hallados', valor: props.conteo.noEncontrados },
  { etiqueta: 'Sobrantes', valor: props.conteo.sobrantes },
]);
</script>

<template>
  <TarjetaBase class="space-y-3">
    <dl class="grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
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
      :aria-label="textoDeAvance(conteo)"
      class="h-2 overflow-hidden rounded-full bg-tierra-100 dark:bg-tierra-700"
    >
      <div class="h-full rounded-full bg-campo-600 transition-all" :style="{ width: `${porcentaje}%` }" />
    </div>
  </TarjetaBase>
</template>
