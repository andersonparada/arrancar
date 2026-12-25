<script setup lang="ts">
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { tituloDeDocumento } from '../../composables/detalles-de-documento';
import { excesoPorRetencion, textoDelNeto } from '../../composables/cobros/neto-de-retencion';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';

/** Una factura con saldo: se marca para cobrarla o se escribe cuánto se le cobra. Vacío o cero es «no cobrar». */
const props = defineProps<{
  cargo: CargoParaCobrar;
  error?: string;
  faltante?: number;
  /** Lo que las retenciones de este cobro le bajan a la factura, en centavos. */
  retenido?: number;
}>();
/** `entero`: se pidió cubrirla completa; el monto lo pone el sistema. */
const emit = defineEmits<{ entero: [monto: string] }>();
const monto = defineModel<string>({ default: '' });
const perdonar = defineModel<boolean>('perdonar', { default: false });
const cobrando = computed(() => (aCentavos(monto.value) ?? 0) > 0);
const titulo = computed(() => tituloDeDocumento(props.cargo));
const escribir = (valor: string | number | null | undefined): void => {
  monto.value = valor === null || valor === undefined ? '' : String(valor);
};
const neto = computed(() => textoDelNeto(props.cargo, props.retenido));
const exceso = computed(() => excesoPorRetencion(monto.value, props.cargo, props.retenido));
const alternar = (): void => {
  if (cobrando.value) monto.value = '';
  else emit('entero', neto.value);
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
          :revisar="errorDeMonto"
          tipo="number"
          paso="0.01"
          :error="exceso ?? error"
          @update:model-value="escribir"
        />
      </div>
      <BotonBase variante="secundario" @click="emit('entero', neto)">Todo</BotonBase>
    </div>
    <BotonBase v-if="exceso && neto" class="mt-2 sm:ml-8" variante="secundario" pequeno @click="emit('entero', neto)">
      Usar {{ formatearMonto(neto) }}
    </BotonBase>
    <label v-if="faltante" class="mt-2 flex items-start gap-2 text-sm sm:ml-8">
      <input v-model="perdonar" type="checkbox" class="mt-0.5 size-5 shrink-0 rounded accent-campo-700" />
      <span>
        Perdonar los {{ formatearMonto(centavosATexto(faltante)) }} que faltan (diferencia menor): la factura queda
        saldada. No rebaja la venta ni su IVA.
      </span>
    </label>
  </li>
</template>
