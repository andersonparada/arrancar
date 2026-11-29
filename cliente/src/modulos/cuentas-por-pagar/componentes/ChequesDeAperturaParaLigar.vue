<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  diferenciaConElCheque,
  estadoDelPanelDeCheques,
  textoDeLaSumaConElCheque,
} from '../composables/pagos/cheques-de-apertura';
import type { ChequeDeApertura } from '../servicios/tipos-de-pagos';

/**
 * Los cheques posfechados de la carga inicial que todavía no pagan nada en Cuentas por pagar: los del nombre del
 * proveedor primero. El monto y la fecha del pago son los del cheque; se dice cuánto falta o sobra para igualarlo.
 */
const props = defineProps<{
  cheques: ChequeDeApertura[];
  /** Lo que suman hoy los documentos escritos, en centavos. */
  total: number;
  error?: string;
  cargando: boolean;
  /** Por qué falló la carga de la lista; vacío si salió bien. */
  errorDeCarga?: string;
}>();
const emit = defineEmits<{ reintentar: [] }>();
const elegido = defineModel<string>({ default: '' });
const cheque = computed(() => props.cheques.find(({ movimientoId }) => movimientoId === elegido.value) ?? null);
const estado = computed(() => estadoDelPanelDeCheques(props.cargando, props.errorDeCarga ?? '', props.cheques.length));
const diferencia = computed(() => (cheque.value ? diferenciaConElCheque(props.total, cheque.value) : 0));
const estadoDeLaSuma = computed(() => (cheque.value ? textoDeLaSumaConElCheque(props.total, cheque.value) : ''));
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="mb-1 text-sm font-medium text-tierra-700 dark:text-tierra-200">
      Cheque posfechado de la carga inicial <span class="text-red-600" aria-hidden="true">*</span>
    </legend>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Use esta forma si el cheque ya está en Bancos como posfechado de apertura y estas facturas del saldo inicial son
      las que pagaba. Los de este proveedor salen primero.
    </p>
    <p v-if="estado === 'cargando'" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">
      Cargando cheques…
    </p>
    <div
      v-else-if="estado === 'error'"
      class="space-y-2 rounded-lg bg-red-50 px-3 py-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200"
      role="alert"
    >
      <p>No se pudieron cargar los cheques. {{ errorDeCarga }} No registre el cheque otra vez en Bancos.</p>
      <button
        type="button"
        class="rounded-lg px-3 py-1.5 font-medium ring-1 ring-red-400 hover:bg-red-100 dark:hover:bg-red-900/40"
        @click="emit('reintentar')"
      >
        Reintentar
      </button>
    </div>
    <p
      v-else-if="estado === 'vacio'"
      class="rounded-lg bg-tierra-100 px-3 py-3 text-sm text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200"
      role="status"
    >
      No hay cheques posfechados de apertura sin ligar. Si el cheque no está en Bancos, regístrelo primero como
      posfechado en los saldos iniciales de su cuenta bancaria.
    </p>
    <label
      v-for="opcion in cheques"
      :key="opcion.movimientoId"
      class="flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ring-tierra-200 has-checked:bg-campo-50 has-checked:ring-2 has-checked:ring-campo-500 has-focus-visible:ring-2 has-focus-visible:ring-campo-500 dark:ring-tierra-700 dark:has-checked:bg-campo-950/30"
    >
      <input
        v-model="elegido"
        type="radio"
        name="cheque-de-apertura-para-ligar"
        :value="opcion.movimientoId"
        class="mt-1 size-4 accent-campo-700"
      />
      <span class="min-w-0 flex-1 text-sm">
        <span class="block font-medium">
          Cheque {{ opcion.numero ?? 'sin número' }} · {{ opcion.cuentaBancariaNombre }} ·
          {{ formatearFecha(opcion.fecha) }}
        </span>
        <span class="block text-tierra-600 dark:text-tierra-300">
          Por <strong>{{ formatearMonto(opcion.monto) }}</strong>
          <template v-if="opcion.beneficiario"> · a nombre de {{ opcion.beneficiario }}</template>
          <template v-if="opcion.delMismoNombre"> · mismo nombre del proveedor</template>
        </span>
      </span>
    </label>
    <p
      v-if="cheque"
      class="rounded-lg px-3 py-2 text-sm"
      :class="
        diferencia === 0
          ? 'bg-campo-50 text-campo-900 dark:bg-campo-950/30 dark:text-campo-100'
          : 'bg-trigo-100 text-tierra-800 dark:bg-tierra-800 dark:text-tierra-100'
      "
      role="status"
    >
      {{ estadoDeLaSuma }}
    </p>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
