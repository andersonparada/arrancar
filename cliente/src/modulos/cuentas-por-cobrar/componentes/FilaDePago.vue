<script setup lang="ts">
import { computed } from 'vue';
import { X } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { centavosDeMonto, errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  sugerenciasDeRecibido,
  vueltoDelPago,
  type MedioParaCobrar,
  type PagoEnEdicion,
} from '../composables/edicion-de-cobro';

/**
 * Un pago de la venta: medio y monto. En efectivo pide lo que el cliente entrega, con billetes sugeridos y el vuelto a la
 * vista; con tarjeta o cheque pide su referencia, y el cheque, su banco.
 */
const props = defineProps<{ medios: MedioParaCobrar[]; puedeQuitar: boolean }>();
const pago = defineModel<PagoEnEdicion>({ required: true });
defineEmits<{ quitar: [] }>();

const opciones = computed(() => props.medios.map((medio) => ({ valor: medio.id, texto: medio.nombre })));
const medio = computed(() => props.medios.find((candidato) => candidato.id === pago.value.medioId) ?? null);
const vuelto = computed(() => vueltoDelPago(pago.value));
const billetes = computed(() => sugerenciasDeRecibido(centavosDeMonto(pago.value.monto) ?? 0));
const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
</script>

<template>
  <fieldset class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <div class="flex items-end gap-2">
      <div class="min-w-0 flex-1">
        <CampoSelector v-model="pago.medioId" etiqueta="Medio de pago" :opciones="opciones" requerido />
      </div>
      <button
        v-if="puedeQuitar"
        type="button"
        class="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-tierra-100 dark:hover:bg-tierra-800"
        aria-label="Quitar este pago"
        @click="$emit('quitar')"
      >
        <X class="size-5" aria-hidden="true" />
      </button>
    </div>
    <CampoTexto v-model="pago.monto" etiqueta="Monto (Q)" modo-de-entrada="decimal" requerido :revisar="errorDeMonto" />

    <template v-if="medio?.esEfectivo">
      <CampoTexto v-model="pago.recibido" etiqueta="Recibe (Q)" modo-de-entrada="decimal" :revisar="errorDeMonto" />
      <div v-if="billetes.length > 0" class="flex flex-wrap gap-2" role="group" aria-label="Billetes sugeridos">
        <button
          v-for="billete in billetes"
          :key="billete"
          type="button"
          class="min-h-10 rounded-full bg-tierra-100 px-4 text-sm font-medium tabular-nums hover:bg-tierra-200 dark:bg-tierra-800 dark:hover:bg-tierra-700"
          @click="pago.recibido = centavosATexto(billete)"
        >
          {{ enMonto(billete) }}
        </button>
      </div>
      <p
        v-if="vuelto !== null"
        class="text-lg font-bold tabular-nums text-campo-800 dark:text-campo-300"
        aria-live="polite"
      >
        Vuelto: {{ enMonto(vuelto) }}
      </p>
    </template>
    <template v-else-if="medio">
      <CampoTexto
        v-model="pago.referencia"
        :etiqueta="medio.pideReferencia ? 'Número de referencia' : 'Referencia (opcional)'"
        :requerido="medio.pideReferencia"
        sin-correccion
      />
      <CampoTexto v-if="medio.esCheque" v-model="pago.banco" etiqueta="Banco del cheque" requerido />
    </template>
  </fieldset>
</template>
