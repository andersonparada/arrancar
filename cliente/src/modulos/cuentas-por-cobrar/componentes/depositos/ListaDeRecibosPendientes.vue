<script setup lang="ts">
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import type { ReciboPendiente } from '../../servicios/tipos-de-depositos';
import { TEXTO_DE_TRAMO } from '../../textos-de-depositos';

/** Los recibos de efectivo pendientes de depositar, uno por tarjeta con su casilla: se lee bien también en el celular. */
defineProps<{ recibos: ReciboPendiente[]; marcados: string[]; error?: string | undefined }>();
const emit = defineEmits<{ alternar: [cobroId: string] }>();
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="sr-only">Recibos de efectivo por depositar</legend>
    <label
      v-for="recibo in recibos"
      :key="recibo.cobroId"
      class="flex cursor-pointer items-start gap-3 rounded-xl border border-tierra-200 p-3 text-sm has-checked:border-campo-500 has-checked:bg-campo-50 dark:border-tierra-700 dark:has-checked:bg-campo-950"
    >
      <input
        type="checkbox"
        class="mt-1 size-5 shrink-0 accent-campo-600"
        :checked="marcados.includes(recibo.cobroId)"
        @change="emit('alternar', recibo.cobroId)"
      />
      <span class="min-w-0 flex-1">
        <span class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span class="font-semibold">Recibo {{ recibo.numeroImpreso ?? 'sin número' }}</span>
          <span class="font-semibold">{{ formatearMonto(recibo.monto) }}</span>
        </span>
        <span class="block truncate text-tierra-600 dark:text-tierra-300">{{ recibo.clienteNombre }}</span>
        <span class="mt-1 flex flex-wrap items-center gap-2 text-xs text-tierra-500">
          {{ formatearFecha(recibo.fecha) }}
          <InsigniaBase :tono="recibo.dias > 7 ? 'rojo' : 'tierra'">{{ TEXTO_DE_TRAMO[recibo.tramo] }}</InsigniaBase>
        </span>
      </span>
    </label>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
