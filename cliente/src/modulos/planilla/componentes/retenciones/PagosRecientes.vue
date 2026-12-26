<script setup lang="ts">
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { numeroDelPago } from '../../composables/orden/numero-del-pago';
import type { PagoDeRetencion } from '../../servicios/retenciones.tipos';

/** Los pagos ya hechos, para abrirlos. */
defineProps<{ pagos: PagoDeRetencion[] }>();
</script>

<template>
  <DetallePlegable v-if="pagos.length">
    <summary class="cursor-pointer py-2 text-sm font-semibold">Pagos hechos ({{ pagos.length }})</summary>
    <ul class="divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
      <li v-for="pago in pagos" :key="pago.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <RouterLink
          class="min-w-0 font-medium wrap-break-word underline"
          :to="{ name: 'planilla.retenciones.pago', params: { pagoId: pago.id } }"
        >
          {{ numeroDelPago(pago) }} · {{ formatearFecha(pago.fecha) }} · {{ pago.beneficiario.nombre }}
        </RouterLink>
        <span class="tabular-nums">{{ pago.monto === null ? '—' : formatearMonto(pago.monto) }}</span>
        <InsigniaBase v-if="pago.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
        <InsigniaBase v-if="pago.senales?.autorizaciones.some((s) => s.contrasenaPuestaPorOtro)" tono="trigo">
          Revisar quién autorizó
        </InsigniaBase>
      </li>
    </ul>
  </DetallePlegable>
</template>
