<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_CONSTANCIA } from '../../composables/pagos/textos-de-pagos';
import type { ReciboDelPago } from '../../servicios/pagos.tipos';

/**
 * Las personas de un pago, con su monto y, en el efectivo, si ya recibieron y si firmaron o pusieron huella. Ofrece
 * deshacer la entrega de quienes vengan en `porDeshacer`.
 */
defineProps<{ recibos: ReciboDelPago[]; conEntrega: boolean; porDeshacer: ReciboDelPago[] }>();
const emit = defineEmits<{ deshacer: [recibo: ReciboDelPago] }>();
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
        <span class="min-w-0 break-words font-medium" :class="recibo.vigente ? '' : 'text-tierra-500 line-through'">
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
          <span v-if="!recibo.vigente" class="text-tierra-600 dark:text-tierra-300">Ya no está en este pago</span>
          <BotonBase v-if="porDeshacer.includes(recibo)" variante="fantasma" pequeno @click="emit('deshacer', recibo)">
            Deshacer entrega
          </BotonBase>
          <span v-if="recibo.monto !== null" class="tabular-nums">{{ formatearMonto(recibo.monto) }}</span>
        </span>
      </li>
    </ul>
  </TarjetaBase>
</template>
