<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import type { SaldoDeDocumento } from '../../servicios/tipos-de-aplicaciones';

/** Una factura con saldo: se marca para rebajarla o se escribe cuánto. Vacío o cero es «no rebajar». */
const props = defineProps<{ factura: SaldoDeDocumento; error?: string }>();
const monto = defineModel<string>({ default: '' });
const rebajando = computed(() => (aCentavos(monto.value) ?? 0) > 0);
const titulo = computed(() => tituloDeDocumento(props.factura));
const escribir = (valor: string | number | null | undefined): void => {
  monto.value = valor === null || valor === undefined ? '' : String(valor);
};
const alternar = (): void => {
  monto.value = rebajando.value ? '' : props.factura.saldo;
};
</script>

<template>
  <li
    class="rounded-xl p-3 ring-1 ring-tierra-200 sm:p-4 dark:ring-tierra-700"
    :class="{ 'bg-campo-50/50 dark:bg-campo-950/20': rebajando }"
  >
    <div class="flex items-start gap-3">
      <input
        type="checkbox"
        class="mt-1 size-5 shrink-0 rounded accent-campo-700"
        :checked="rebajando"
        :aria-label="`Rebajar ${titulo}`"
        @change="alternar"
      />
      <div class="min-w-0 flex-1">
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {{ titulo }}
          <InsigniaBase v-if="factura.vencido" tono="rojo">Vencida</InsigniaBase>
        </p>
        <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
          Emitida {{ formatearFecha(factura.fechaEmision) }}
          <template v-if="factura.vencimiento"> · vence {{ formatearFecha(factura.vencimiento) }}</template>
          · debe <strong>{{ formatearMonto(factura.saldo) }}</strong>
        </p>
      </div>
    </div>
    <div class="mt-3 flex items-end gap-2 sm:ml-8">
      <div class="min-w-0 flex-1 sm:max-w-56">
        <CampoTexto
          :model-value="monto"
          etiqueta="Monto que rebaja"
          tipo="number"
          paso="0.01"
          :error="error"
          @update:model-value="escribir"
        />
      </div>
      <BotonBase variante="secundario" @click="escribir(factura.saldo)">Todo</BotonBase>
    </div>
  </li>
</template>
