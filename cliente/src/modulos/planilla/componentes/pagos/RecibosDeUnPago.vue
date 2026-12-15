<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_CONSTANCIA } from '../../composables/pagos/textos-de-pagos';
import type { ReciboDelPago } from '../../servicios/pagos.tipos';

/** Las personas de un pago, con su monto y, en el efectivo, si ya recibieron y si firmaron o pusieron huella. */
defineProps<{ recibos: ReciboDelPago[]; conEntrega: boolean }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">Personas de este pago</h2>
    <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
      <li
        v-for="recibo in recibos"
        :key="recibo.reciboId"
        class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
      >
        <span class="min-w-0 truncate font-medium" :class="recibo.vigente ? '' : 'text-tierra-500 line-through'">
          {{ recibo.nombreDelTrabajador }}
        </span>
        <span class="flex items-center gap-3 text-sm">
          <span
            v-if="conEntrega && recibo.vigente"
            class="inline-flex items-center gap-1 text-tierra-600 dark:text-tierra-300"
          >
            <template v-if="recibo.entregadoEn">
              <Check class="size-4 text-campo-700 dark:text-campo-400" aria-hidden="true" />
              {{ recibo.constancia ? NOMBRES_DE_CONSTANCIA[recibo.constancia] : 'Entregado' }} ·
              {{ formatearFechaHora(recibo.entregadoEn) }}
            </template>
            <template v-else>Falta entregar</template>
          </span>
          <span v-if="recibo.monto !== null" class="tabular-nums">{{ formatearMonto(recibo.monto) }}</span>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
