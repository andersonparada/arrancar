<script setup lang="ts">
import { computed } from 'vue';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Venta } from '../../servicios/ventas.api';

/**
 * El papel que se da a quien pagó y todavía no tiene factura. No es factura: sin serie, sin IVA y sin numeración propia;
 * solo la referencia interna de la venta.
 */
const props = defineProps<{ venta: Venta; empresa: string }>();
const pagos = computed(() => props.venta.pagos.filter((pago) => pago.vigente && !pago.chequeRechazado));
const pagado = computed(() =>
  centavosATexto(pagos.value.reduce((suma, pago) => suma + (aCentavos(pago.monto) ?? 0), 0)),
);
</script>

<template>
  <article
    aria-label="Constancia de pago"
    class="mx-auto max-w-xs space-y-2 rounded-lg bg-white p-4 text-sm text-black ring-1 ring-tierra-200 print:ring-0"
  >
    <header class="text-center">
      <p class="font-semibold break-words">{{ empresa }}</p>
      <h2 class="text-base font-bold">Constancia de pago</h2>
      <p class="font-semibold uppercase">No es factura</p>
    </header>
    <p>Fecha: {{ formatearFecha(venta.fecha) }}</p>
    <p>Ref. interna: {{ venta.numero }}</p>
    <p class="break-words">Recibimos de: {{ venta.nombreDelCliente }}</p>
    <ul class="border-y border-dashed border-black py-2">
      <li v-for="pago in pagos" :key="pago.id" class="flex justify-between gap-3">
        <span>{{ pago.medio }}</span>
        <span class="tabular-nums">{{ formatearMonto(pago.monto) }}</span>
      </li>
    </ul>
    <p class="flex justify-between gap-3 text-base font-bold">
      <span>Pagado</span><span class="tabular-nums">{{ formatearMonto(pagado) }}</span>
    </p>
    <p>Su factura se le entregará en cuanto salga.</p>
  </article>
</template>
