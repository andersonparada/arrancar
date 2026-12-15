<script setup lang="ts">
import { computed } from 'vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Planilla } from '../../servicios/planillas.api';

/** Las cifras de la planilla: recibos, devengado, descuentos y neto. Sin permiso de ver montos no se muestran. */
const props = defineProps<{ planilla: Planilla; recibos: number }>();
const totales = computed(() => [
  { etiqueta: 'Recibos', valor: String(props.recibos) },
  { etiqueta: 'Devengado', valor: formatearMonto(props.planilla.totalDevengado) },
  { etiqueta: 'Descuentos', valor: formatearMonto(props.planilla.totalDescuentos) },
  { etiqueta: 'Neto a pagar', valor: formatearMonto(props.planilla.totalNeto), destacado: true },
]);
</script>

<template>
  <TotalesDelReporte titulo="Totales de la planilla" :totales="totales" />
</template>
