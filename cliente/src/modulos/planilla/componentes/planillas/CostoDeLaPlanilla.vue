<script setup lang="ts">
import { computed } from 'vue';
import { Lock, Wallet } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CostoDeLaPlanilla } from '../../composables/planillas/costo-de-planilla';

/** Lo que le cuesta la planilla a la empresa: lo que gana el personal más los aportes y las provisiones que paga ella. */
const props = defineProps<{ costo: CostoDeLaPlanilla | null; veMontos: boolean; calculada: boolean }>();

const totales = computed(() => [
  { etiqueta: 'Devengado por el personal', valor: formatearMonto(props.costo?.devengado) },
  { etiqueta: 'Aportes de la empresa', valor: formatearMonto(props.costo?.aportes) },
  { etiqueta: 'Provisiones', valor: formatearMonto(props.costo?.provisiones) },
  { etiqueta: 'Costo total para la empresa', valor: formatearMonto(props.costo?.total), destacado: true },
]);
</script>

<template>
  <EstadoVacio
    v-if="!veMontos"
    :icono="Lock"
    titulo="Falta el permiso para ver montos"
    descripcion="El costo de la planilla es todo dinero. Pida a quien administra los roles el permiso «Ver montos de la planilla»."
  />
  <EstadoVacio
    v-else-if="!calculada || !costo"
    :icono="Wallet"
    titulo="El costo sale al calcular"
    descripcion="Calcule la planilla y aquí verá cuánto le cuesta a la empresa."
  />
  <div v-else class="space-y-3">
    <TotalesDelReporte titulo="Costo de la planilla" :totales="totales" />
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Las provisiones (aguinaldo, bono 14, vacaciones e indemnización) son dinero que la empresa aparta; no se pagan a
      la persona en esta planilla.
    </p>
  </div>
</template>
