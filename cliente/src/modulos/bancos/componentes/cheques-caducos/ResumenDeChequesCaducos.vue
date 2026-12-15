<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReporteDeChequesCaducos } from '../../servicios/cheques-caducos.api';

/** El total de cheques y su monto, y con qué plazo se armó el reporte. */
const props = defineProps<{ reporte: ReporteDeChequesCaducos }>();
const hayMonedaExtranjera = computed(() => props.reporte.porMoneda.some(({ moneda }) => moneda !== 'GTQ'));
</script>

<template>
  <section aria-label="Resumen" class="space-y-1">
    <p class="text-lg font-semibold">
      {{ reporte.totalDeCheques }} {{ reporte.totalDeCheques === 1 ? 'cheque' : 'cheques' }} ·
      {{ formatearMonto(reporte.montoTotal) }}
    </p>
    <p v-if="hayMonedaExtranjera" class="text-sm text-tierra-600 dark:text-tierra-300">
      El total es el equivalente en quetzales al tipo con que se emitió cada cheque. Por moneda:
      <span v-for="(total, indice) in reporte.porMoneda" :key="total.moneda" class="whitespace-nowrap">
        {{ indice ? ' · ' : '' }}{{ total.cantidad }} en {{ total.moneda }} ({{
          formatearMonto(total.monto, total.moneda)
        }})
      </span>
    </p>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Emitidos y sin cobrar con más de {{ reporte.mesesDeAntiguedad }}
      {{ reporte.mesesDeAntiguedad === 1 ? 'mes' : 'meses' }} (fecha anterior al
      {{ formatearFecha(reporte.fechaDeCorte) }}).
    </p>
  </section>
</template>
