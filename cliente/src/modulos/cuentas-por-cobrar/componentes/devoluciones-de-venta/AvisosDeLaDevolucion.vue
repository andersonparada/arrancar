<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { avisosDelCamino } from '../../composables/devoluciones-de-venta/devolucion-certificada';
import type { DatosParaDevolver } from '../../servicios/devoluciones-de-venta.api';

/** Lo que conviene saber antes de escribir: cuánto debe, quién tendrá que autorizar y qué falta. */
const props = defineProps<{ datos: DatosParaDevolver; faltaTranscribir: boolean }>();
const avisos = computed(() => {
  const { deudaDeLaVenta, plazoVencido, montoSinAutorizacion, retenido, maximoPorDevolver } = props.datos;
  const quien =
    Number(montoSinAutorizacion) > 0
      ? `Si lo devuelto de esta venta pasa de ${formatearMonto(montoSinAutorizacion)}, otra persona debe autorizarlo.`
      : 'Otra persona con permiso debe autorizar la devolución.';
  return [
    ...avisosDelCamino(props.datos),
    ...(Number(deudaDeLaVenta) > 0
      ? [`De esta venta todavía se deben ${formatearMonto(deudaDeLaVenta)}: la devolución baja eso primero.`]
      : []),
    ...(Number(retenido) > 0
      ? [
          `El cliente retuvo ${formatearMonto(retenido)} y ese dinero no se recibió: puede devolver hasta ${formatearMonto(maximoPorDevolver)}. Lo de la retención lo decide su contador.`,
        ]
      : []),
    ...(plazoVencido ? ['Ya pasó el plazo para devolver: otra persona debe autorizarlo.'] : [quien]),
    ...(props.faltaTranscribir
      ? ['La venta tiene factura: para anotar su nota hace falta el permiso de transcribir documentos.']
      : []),
  ];
});
</script>

<template>
  <ul class="space-y-1 rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="note">
    <li v-for="aviso in avisos" :key="aviso">{{ aviso }}</li>
  </ul>
</template>
