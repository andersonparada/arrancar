<script setup lang="ts">
import { totalesDeSaldosEnMoneda } from '../../composables/reportes/resumen-de-reportes';
import type { SeccionDeSaldosEnMoneda } from '../../servicios/tipos-de-reportes';
import BloqueDeSaldos from './BloqueDeSaldos.vue';
import TotalesDelReporte from './TotalesDelReporte.vue';

/**
 * R1 de una moneda extranjera: sus cifras van en su moneda, nunca sumadas con las de quetzales; el equivalente en
 * quetzales es el del tipo de la fecha de corte.
 */
const props = defineProps<{ seccion: SeccionDeSaldosEnMoneda; corte: string }>();
</script>

<template>
  <section :aria-label="`Saldos en ${seccion.moneda}`" class="space-y-4 print:break-before-page">
    <h2 class="border-b border-tierra-200 pb-1 text-xl font-semibold dark:border-tierra-700">
      Saldos en {{ seccion.moneda }}
    </h2>
    <TotalesDelReporte :totales="totalesDeSaldosEnMoneda(props.seccion)" :titulo="`Totales en ${seccion.moneda}`" />
    <BloqueDeSaldos
      v-if="seccion.acreedores.length"
      :titulo="`Proveedores con saldo acreedor en ${seccion.moneda}`"
      descripcion="Lo que la empresa les debe en esta moneda (neto de sus saldos a favor)."
      :filas="seccion.acreedores"
      :totales="seccion.totales.acreedores"
      :corte="corte"
      :moneda="seccion.moneda"
    />
    <BloqueDeSaldos
      v-if="seccion.deudores.length"
      :titulo="`Proveedores con saldo deudor en ${seccion.moneda}`"
      descripcion="Lo que los proveedores le deben a la empresa en esta moneda, en positivo."
      :filas="seccion.deudores"
      :totales="seccion.totales.deudores"
      :corte="corte"
      :moneda="seccion.moneda"
      deudor
    />
  </section>
</template>
