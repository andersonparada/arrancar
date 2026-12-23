<script setup lang="ts">
import { computed } from 'vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CargoPendiente } from '../../servicios/tipos-de-pagos-en-caja';

/** Un documento con saldo: marcarlo lo paga completo; el monto se puede bajar. */
const props = defineProps<{ cargo: CargoPendiente; error?: string }>();
const monto = defineModel<string>({ default: '' });
const marcado = computed(() => (aCentavos(monto.value) ?? 0) > 0);
const escribir = (valor: string | number | null | undefined): void => void (monto.value = String(valor ?? ''));
const alternar = (): void => void (monto.value = marcado.value ? '' : props.cargo.saldo);
</script>

<template>
  <li
    class="flex flex-col gap-3 rounded-xl p-3 ring-1 ring-tierra-200 sm:flex-row sm:items-center dark:ring-tierra-700"
    :class="{ 'bg-campo-50/50 dark:bg-campo-950/20': marcado }"
  >
    <label class="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
      <input type="checkbox" class="mt-1 size-5 shrink-0 accent-campo-700" :checked="marcado" @change="alternar" />
      <span class="min-w-0">
        <span class="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {{ cargo.documento }}
          <InsigniaBase tono="tierra">{{ cargo.clase === 'formal' ? 'Fiscal' : 'Control' }}</InsigniaBase>
          <InsigniaBase v-if="cargo.vencido" tono="rojo">Vencido</InsigniaBase>
        </span>
        <span class="block text-sm text-tierra-600 dark:text-tierra-300">
          {{ formatearFecha(cargo.fecha) }}
          <template v-if="cargo.vencimiento"> · vence {{ formatearFecha(cargo.vencimiento) }}</template>
          · debe <strong>{{ formatearMonto(cargo.saldo) }}</strong>
        </span>
      </span>
    </label>
    <div class="sm:w-44">
      <CampoTexto
        :model-value="monto"
        :etiqueta="`Abona a ${cargo.documento}`"
        tipo="number"
        paso="0.01"
        modo-de-entrada="decimal"
        :error="error"
        @update:model-value="escribir"
      />
    </div>
  </li>
</template>
