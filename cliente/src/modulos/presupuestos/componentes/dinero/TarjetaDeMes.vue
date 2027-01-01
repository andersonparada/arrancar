<script setup lang="ts">
import { CircleAlert } from 'lucide-vue-next';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import { idDelMes } from '../../composables/dinero/ir-al-mes';
import type { Previsto, TarjetaDeMes } from '../../composables/dinero/meses-de-dinero';
import type { ImpuestoDelMes } from '../../servicios/dinero.api';
import LadoDelMes from './LadoDelMes.vue';

/** Un mes: cerrado dice con cuánto termina; abierto, de dónde sale cada cifra. */
defineProps<{ tarjeta: TarjetaDeMes; abierta: boolean }>();
const emit = defineEmits<{ marcar: [previsto: Previsto]; impuesto: [mes: string, impuesto: ImpuestoDelMes] }>();
</script>

<template>
  <DetallePlegable
    :id="idDelMes(tarjeta.mes)"
    :abrir="abierta"
    class="scroll-mt-20 rounded-2xl bg-white ring-1 dark:bg-tierra-800/60"
    :class="tarjeta.falta ? 'ring-2 ring-red-600' : 'ring-tierra-200/70 dark:ring-tierra-700'"
  >
    <summary class="cursor-pointer rounded-2xl p-4">
      <span
        class="inline-flex w-[calc(100%-1.5rem)] flex-col items-start align-top sm:flex-row sm:flex-wrap sm:justify-between"
      >
        <span class="font-semibold first-letter:uppercase">{{ formatearMes(tarjeta.mes) }}</span>
        <span
          class="flex items-center gap-1 font-semibold tabular-nums"
          :class="tarjeta.falta && 'text-red-700 dark:text-red-300'"
        >
          <CircleAlert v-if="tarjeta.falta" class="size-4 shrink-0" aria-hidden="true" />
          {{ tarjeta.falta ? 'Falta' : 'Queda' }}
          {{ formatearMonto(tarjeta.falta ? tarjeta.termina.replace('-', '') : tarjeta.termina) }}
        </span>
        <span class="w-full text-sm text-tierra-600 tabular-nums dark:text-tierra-300">
          Entra {{ formatearMonto(tarjeta.entra) }} · Sale {{ formatearMonto(tarjeta.sale) }}
        </span>
      </span>
    </summary>
    <div class="space-y-3 border-t border-tierra-200 p-4 text-sm dark:border-tierra-700">
      <p class="tabular-nums">Empieza con {{ formatearMonto(tarjeta.empieza) }}</p>
      <LadoDelMes
        v-for="lado in tarjeta.lados"
        :key="lado.sentido"
        :lado="lado"
        :impuestos="lado.sentido === 'sale' ? tarjeta.impuestos : []"
        @marcar="(previsto) => emit('marcar', previsto)"
        @impuesto="(impuesto) => emit('impuesto', tarjeta.mes, impuesto)"
      />
      <p class="border-t border-tierra-200 pt-2 font-semibold tabular-nums dark:border-tierra-700">
        Termina con {{ formatearMonto(tarjeta.termina) }}
      </p>
    </div>
  </DetallePlegable>
</template>
