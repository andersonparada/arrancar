<script setup lang="ts">
import { usarMonedaDeLaCuenta } from '../../composables/comunes/moneda-inyectada';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CuotaConMarca } from '../../servicios/conciliaciones.api';

/** Las cuotas de compras en cuotas que el emisor puede haber facturado en este corte, con su casilla de marcar. */
defineProps<{ cuotas: CuotaConMarca[]; editable: boolean }>();
const emit = defineEmits<{ alternar: [cuotaId: string] }>();

const descripcion = (c: CuotaConMarca): string =>
  `Cuota ${c.numero} de ${c.totalDeCuotas} · ${c.beneficiario ?? c.referencia ?? '—'}`;

/** La moneda de la cuenta de la pantalla: todos los montos van en ella. */
const moneda = usarMonedaDeLaCuenta();
</script>

<template>
  <TarjetaBase v-if="cuotas.length" class="divide-y divide-tierra-100 p-0 dark:divide-tierra-800">
    <div class="space-y-1 px-4 py-3">
      <p class="text-sm font-semibold">Cuotas de compras en cuotas</p>
      <p v-if="editable" class="text-xs text-tierra-600 dark:text-tierra-300">
        Marque las cuotas que aparecen en el estado de cuenta de este corte. Las que no marque quedan como «Cuotas por
        facturar del emisor».
      </p>
    </div>
    <label
      v-for="cuota in cuotas"
      :key="cuota.id"
      class="flex items-start gap-3 px-4 py-3 text-sm"
      :class="editable ? 'cursor-pointer hover:bg-tierra-50 dark:hover:bg-tierra-800/50' : ''"
    >
      <input
        type="checkbox"
        class="size-4 rounded border-tierra-300 text-campo-600 focus:ring-campo-500"
        :checked="cuota.marcada"
        :disabled="!editable"
        @change="emit('alternar', cuota.id)"
      />
      <span class="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-start sm:gap-3">
        <span class="shrink-0 text-xs text-tierra-500 sm:w-24 sm:text-sm">{{ formatearFecha(cuota.fecha) }}</span>
        <span class="block min-w-0 flex-1 break-words">{{ descripcion(cuota) }}</span>
      </span>
      <span class="shrink-0 whitespace-nowrap font-semibold text-red-700 dark:text-red-400">
        {{ formatearMonto(cuota.monto, moneda) }}
      </span>
    </label>
  </TarjetaBase>
</template>
