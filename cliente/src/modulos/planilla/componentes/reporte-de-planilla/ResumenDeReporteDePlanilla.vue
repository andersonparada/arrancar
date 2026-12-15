<script setup lang="ts">
import { computed } from 'vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReporteDePlanilla } from '../../servicios/reporte-de-planilla.api';

/** Las cifras de arriba del reporte: recibos, devengado, descuentos, neto y lo que la empresa aporta. */
const props = defineProps<{ reporte: ReporteDePlanilla }>();
const totales = computed(() => {
  const sumas = props.reporte.totales;
  return [
    { etiqueta: 'Recibos', valor: String(props.reporte.filas.length) },
    { etiqueta: 'Devengado', valor: formatearMonto(sumas.devengado) },
    { etiqueta: 'Descuentos', valor: formatearMonto(sumas.descuentos) },
    { etiqueta: 'Neto a pagar', valor: formatearMonto(sumas.neto), destacado: true },
    { etiqueta: 'Aportes de la empresa', valor: formatearMonto(sumas.aportes) },
  ];
});
</script>

<template>
  <TotalesDelReporte titulo="Totales de la planilla" :totales="totales" />
</template>
