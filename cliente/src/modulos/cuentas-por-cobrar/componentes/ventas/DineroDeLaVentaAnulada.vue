<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { destinoDelPago } from '../../composables/destino-del-dinero';
import type { Venta } from '../../servicios/ventas.api';

/** El rastro del dinero de una venta anulada. Solo se ve en la ficha: no se imprime ni se comparte. */
defineProps<{ venta: Venta }>();
</script>

<template>
  <TarjetaBase class="space-y-2">
    <h2 class="font-semibold">Qué pasó con el dinero</h2>
    <p class="text-sm">
      <span v-if="venta.fechaDeAnulacion">Anulada el {{ formatearFecha(venta.fechaDeAnulacion) }}. </span>
      <span v-if="venta.motivoDeAnulacion" class="break-words">Motivo: {{ venta.motivoDeAnulacion }}</span>
    </p>
    <ul v-if="venta.pagos.length > 0" class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
      <li v-for="pago in venta.pagos" :key="pago.id" class="py-1.5">
        <p class="flex justify-between gap-2 font-medium">
          <span>{{ pago.medio }}</span
          ><span class="tabular-nums">{{ formatearMonto(pago.monto) }}</span>
        </p>
        <p class="break-words text-tierra-600 dark:text-tierra-300">{{ destinoDelPago(pago, venta) }}</p>
      </li>
    </ul>
  </TarjetaBase>
</template>
