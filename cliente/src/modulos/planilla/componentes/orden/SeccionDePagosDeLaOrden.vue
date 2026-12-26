<script setup lang="ts">
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { numeroDelPago } from '../../composables/orden/numero-del-pago';
import type { PagoDeRetencion } from '../../servicios/retenciones.tipos';

/** Los pagos que se han hecho de lo retenido por la orden. */
defineProps<{ pagos: PagoDeRetencion[] }>();
</script>

<template>
  <p v-if="!pagos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
    Todavía no se ha entregado nada de lo retenido por esta orden.
  </p>
  <ul v-else class="space-y-2" aria-label="Pagos de la orden">
    <li v-for="pago in pagos" :key="pago.id">
      <RouterLink
        :to="{ name: 'planilla.retenciones.pago', params: { pagoId: pago.id } }"
        class="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-xl border border-tierra-200 p-3 text-sm hover:bg-tierra-100 focus-visible:outline-2 focus-visible:outline-campo-500 dark:border-tierra-700 dark:hover:bg-tierra-800"
      >
        <span class="min-w-0 wrap-break-word">
          <span class="font-semibold">Pago {{ numeroDelPago(pago) }}</span> · {{ formatearFecha(pago.fecha) }} ·
          {{ pago.receptor }}
        </span>
        <span class="flex items-center gap-2">
          <InsigniaBase v-if="pago.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
          <span class="font-semibold">{{ pago.monto === null ? '' : formatearMonto(pago.monto) }}</span>
        </span>
      </RouterLink>
    </li>
  </ul>
</template>
