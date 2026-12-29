<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResumenDeLados } from '../../composables/compensaciones/edicion-de-compensacion';

/** La barra fija de abajo: las dos sumas, lo que se compensa y lo que queda debiendo cada quien. */
defineProps<{ resumen: ResumenDeLados; nombre: string; enviando: boolean; error?: string }>();
defineEmits<{ igualar: [] }>();
const dinero = (centavos: number): string => formatearMonto(centavosATexto(centavos));
</script>

<template>
  <div
    class="sticky bottom-0 z-10 space-y-2 rounded-t-2xl border border-tierra-200 bg-white p-4 shadow-lg dark:border-tierra-700 dark:bg-tierra-900"
  >
    <dl class="grid grid-cols-2 gap-x-4 text-sm tabular-nums" aria-live="polite">
      <dt>Le deben a usted</dt>
      <dd class="text-right font-semibold">{{ dinero(resumen.meDeben) }}</dd>
      <dt>Usted debe</dt>
      <dd class="text-right font-semibold">{{ dinero(resumen.lesDebo) }}</dd>
    </dl>
    <p v-if="resumen.compensado !== null" class="text-sm">
      Queda: {{ nombre }} le debe {{ dinero(resumen.quedaPorCobrar) }} y usted le debe
      {{ dinero(resumen.quedaPorPagar) }}.
    </p>
    <p v-else class="text-sm font-medium">
      Faltan {{ dinero(Math.abs(resumen.meDeben - resumen.lesDebo)) }} para que las dos sumas sean iguales.
    </p>
    <p v-if="error" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">{{ error }}</p>
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <BotonBase v-if="resumen.meDeben !== resumen.lesDebo" variante="secundario" @click="$emit('igualar')">
        Igualar al menor
      </BotonBase>
      <BotonBase tipo="submit" :cargando="enviando">
        Compensar<template v-if="resumen.compensado !== null"> {{ dinero(resumen.compensado) }}</template>
      </BotonBase>
    </div>
  </div>
</template>
