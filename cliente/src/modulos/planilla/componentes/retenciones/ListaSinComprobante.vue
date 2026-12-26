<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { numeroDelPago } from '../../composables/orden/numero-del-pago';
import type { PagoSinComprobante } from '../../servicios/retenciones.tipos';

/** Pagos a los que falta anotar el recibo de quien recibió. */
defineProps<{ pagos: PagoSinComprobante[] }>();
</script>

<template>
  <TarjetaBase>
    <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
      <li v-for="pago in pagos" :key="pago.pagoId" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <RouterLink
          class="font-medium underline"
          :to="{ name: 'planilla.retenciones.pago', params: { pagoId: pago.pagoId } }"
        >
          Pago {{ numeroDelPago(pago) }} del {{ formatearFecha(pago.fecha) }}
        </RouterLink>
        <span class="tabular-nums">{{ pago.monto === null ? '—' : formatearMonto(pago.monto) }}</span>
        <InsigniaBase tono="trigo">{{ pago.antiguedadEnDias }} días sin comprobante</InsigniaBase>
      </li>
    </ul>
    <p v-if="!pagos.length" class="text-sm">No hay pagos sin comprobante.</p>
  </TarjetaBase>
</template>
