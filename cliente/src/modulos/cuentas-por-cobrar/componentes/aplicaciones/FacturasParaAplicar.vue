<script setup lang="ts">
import { ListChecks } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import type { MontosAplicados } from '../../composables/aplicaciones/edicion-de-aplicacion';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';
import FilaDeFacturaParaAplicar from './FilaDeFacturaParaAplicar.vue';

/**
 * Las facturas del cliente con saldo, la más vieja primero, para marcar cuáles rebaja la nota y con cuánto.
 * «Repartir» llena los montos desde la más vieja con lo que le queda libre a la nota.
 */
defineProps<{
  compatibles: SaldoDeDocumento[];
  incompatibles: SaldoDeDocumento[];
  errores: Record<string, string>;
  /** Con qué se rebaja: una nota de crédito o el saldo a favor de un recibo. */
  origen?: 'nota' | 'recibo';
}>();
const montos = defineModel<MontosAplicados>({ required: true });
defineEmits<{ repartir: [] }>();
const actualizar = (id: string, monto: string): void => {
  montos.value = { ...montos.value, [id]: monto };
};
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold">Facturas que rebaja</h2>
      <BotonBase
        v-if="compatibles.length > 0"
        variante="secundario"
        pequeno
        :icono="ListChecks"
        @click="$emit('repartir')"
      >
        Repartir desde la más vieja
      </BotonBase>
    </div>
    <p
      v-if="compatibles.length === 0"
      class="rounded-lg bg-tierra-100 p-3 text-sm text-tierra-700 dark:bg-tierra-800 dark:text-tierra-200"
    >
      Este cliente no tiene facturas con saldo a las que se pueda aplicar
      {{ origen === 'recibo' ? 'este recibo' : 'esta nota' }}.
    </p>
    <ul v-else class="space-y-2">
      <FilaDeFacturaParaAplicar
        v-for="factura in compatibles"
        :key="factura.id"
        :factura="factura"
        :model-value="montos[factura.id] ?? ''"
        :error="errores[`cargo-${factura.id}`]"
        @update:model-value="actualizar(factura.id, $event)"
      />
    </ul>
    <details
      v-if="incompatibles.length > 0"
      class="rounded-lg bg-trigo-300/20 p-3 text-sm text-tierra-800 dark:bg-trigo-500/10 dark:text-tierra-100"
    >
      <summary class="cursor-pointer font-medium">
        {{ incompatibles.length }}
        {{ incompatibles.length === 1 ? 'documento no se puede' : 'documentos no se pueden' }}
        cruzar con {{ origen === 'recibo' ? 'este recibo sin un cruce' : 'esta nota' }}
      </summary>
      <p v-if="origen === 'recibo'" class="mt-2">
        Un recibo de una venta de control paga documentos fiscales (y al revés) solo con «Cruzar», que pide motivo.
      </p>
      <p v-else class="mt-2">
        Una nota corrige una factura: no rebaja una venta de control ni «Otro cargo (sin factura)». Aplíquela a una
        factura o devuélvala al cliente.
      </p>
      <ul class="mt-1 list-disc pl-5">
        <li v-for="factura in incompatibles" :key="factura.id">{{ tituloDeDocumento(factura) }}</li>
      </ul>
    </details>
  </div>
</template>
