<script setup lang="ts">
import { computed } from 'vue';
import { CheckCircle2, TriangleAlert } from 'lucide-vue-next';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { cuadra, faltaParaCuadrar, textoDeCentavos, type Totales } from '../composables/edicion-de-partida';

/** Lo que suman el Debe y el Haber y, si no cuadra, de qué lado falta y cuánto. */
const props = defineProps<{ totales: Totales }>();
const monto = (centavos: number): string => formatearMonto(textoDeCentavos(centavos));
const falta = computed(() => faltaParaCuadrar(props.totales));
const cuadrada = computed(() => cuadra(props.totales));
const cifra = (centavos: number): string => (props.totales.porRevisar ? 'por revisar' : monto(centavos));
const mensaje = computed(() => {
  if (props.totales.porRevisar) return 'Hay cifras por revisar: corrija los montos marcados.';
  if (cuadrada.value) return 'La partida cuadra.';
  if (!falta.value) return 'Escriba los montos del Debe y del Haber.';
  const lado = falta.value.lado === 'debe' ? 'Debe' : 'Haber';
  return `Falta ${monto(falta.value.centavos)} en el ${lado} para cuadrar.`;
});
</script>

<template>
  <div
    class="rounded-xl p-4 text-sm"
    :class="
      cuadrada
        ? 'bg-campo-100 text-campo-900 dark:bg-campo-900 dark:text-campo-100'
        : 'bg-trigo-300/30 text-tierra-900 dark:bg-trigo-500/20 dark:text-trigo-300'
    "
  >
    <dl class="flex flex-wrap justify-end gap-x-8 gap-y-1 tabular-nums">
      <div class="flex gap-2">
        <dt>Debe</dt>
        <dd class="font-semibold">{{ cifra(totales.debe) }}</dd>
      </div>
      <div class="flex gap-2">
        <dt>Haber</dt>
        <dd class="font-semibold">{{ cifra(totales.haber) }}</dd>
      </div>
    </dl>
    <p class="mt-2 flex items-center justify-end gap-2" role="status" aria-live="polite">
      <component :is="cuadrada ? CheckCircle2 : TriangleAlert" class="size-4 shrink-0" aria-hidden="true" />
      {{ mensaje }}
    </p>
  </div>
</template>
