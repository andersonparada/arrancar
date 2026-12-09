<script setup lang="ts">
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';

/** Las notas de crédito y de abono del cliente con saldo libre: se elige una, con su saldo a la vista. */
defineProps<{ notas: SaldoDeDocumento[]; error?: string }>();
const elegida = defineModel<string | null>({ required: true });
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="mb-1 font-semibold">Nota que se aplica</legend>
    <label
      v-for="nota in notas"
      :key="nota.id"
      class="flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ring-tierra-200 has-[:checked]:bg-campo-50/50 has-[:checked]:ring-2 has-[:checked]:ring-campo-600 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-campo-500 dark:ring-tierra-700 dark:has-[:checked]:bg-campo-950/20"
    >
      <input
        v-model="elegida"
        type="radio"
        name="nota"
        class="mt-1 size-5 shrink-0 accent-campo-700"
        :value="nota.id"
      />
      <span class="min-w-0 flex-1">
        <span class="block font-medium">{{ tituloDeDocumento(nota) }}</span>
        <span class="block text-sm text-tierra-600 dark:text-tierra-300">
          Emitida {{ formatearFecha(nota.fechaEmision) }} · total {{ formatearMonto(nota.total) }} · libre
          <strong>{{ formatearMonto(nota.saldo) }}</strong>
        </span>
      </span>
    </label>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
