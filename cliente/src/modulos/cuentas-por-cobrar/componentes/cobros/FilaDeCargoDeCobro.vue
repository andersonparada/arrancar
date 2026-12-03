<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { nombreDelTipo } from '../../textos-de-cobros';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';

/** Una factura con saldo: se marca para cobrarla o se escribe cuánto se le cobra. Vacío o cero es «no cobrar». */
const props = defineProps<{ cargo: CargoParaCobrar; error?: string }>();
const monto = defineModel<string>({ default: '' });
const cobrando = computed(() => (aCentavos(monto.value) ?? 0) > 0);
const titulo = computed(() => {
  const { tipo, serie, numero } = props.cargo;
  return `${nombreDelTipo(tipo)} ${serie ? `${serie}-${numero}` : numero}`;
});
const escribir = (valor: string | number | null | undefined): void => {
  monto.value = valor === null || valor === undefined ? '' : String(valor);
};
const alternar = (): void => {
  monto.value = cobrando.value ? '' : props.cargo.saldo;
};
</script>

<template>
  <li
    class="rounded-xl p-3 ring-1 ring-tierra-200 sm:p-4 dark:ring-tierra-700"
    :class="{ 'bg-campo-50/50 dark:bg-campo-950/20': cobrando }"
  >
    <div class="flex items-start gap-3">
      <input
        type="checkbox"
        class="mt-1 size-5 shrink-0 rounded accent-campo-700"
        :checked="cobrando"
        :aria-label="`Cobrar ${titulo}`"
        @change="alternar"
      />
      <div class="min-w-0 flex-1">
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {{ titulo }}
          <InsigniaBase v-if="cargo.vencido" tono="rojo">Vencida</InsigniaBase>
        </p>
        <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
          Emitida {{ formatearFecha(cargo.fechaEmision) }}
          <template v-if="cargo.vencimiento"> · vence {{ formatearFecha(cargo.vencimiento) }}</template>
          · debe <strong>{{ formatearMonto(cargo.saldo) }}</strong>
        </p>
      </div>
    </div>
    <div class="mt-3 flex items-end gap-2 sm:ml-8">
      <div class="min-w-0 flex-1 sm:max-w-56">
        <CampoTexto
          :model-value="monto"
          etiqueta="Monto que cubre"
          tipo="number"
          paso="0.01"
          :error="error"
          @update:model-value="escribir"
        />
      </div>
      <BotonBase variante="secundario" @click="escribir(cargo.saldo)">Todo</BotonBase>
    </div>
  </li>
</template>
