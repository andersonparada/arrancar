<script setup lang="ts">
import { watch } from 'vue';
import {
  AYUDA_DE_CLASE_DE_RECIBO,
  NOMBRES_DE_CLASE_DE_RECIBO,
  PREGUNTA_DE_CLASE_DE_RECIBO,
} from '../../composables/pagos-en-caja/textos-del-pago';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';

/**
 * Cuando hay dinero sin documento que abonar y no se puede saber de qué es: con qué recibo queda. La propuesta (si la
 * empresa solo vende de una forma) viene marcada y se puede cambiar.
 */
const props = defineProps<{ error?: string; sugerida?: ClaseDeRecibo | null; ayuda?: string }>();
const clase = defineModel<ClaseDeRecibo | null>({ required: true });
const clases = Object.keys(NOMBRES_DE_CLASE_DE_RECIBO) as ClaseDeRecibo[];

watch(
  () => [clase.value, props.sugerida],
  () => {
    if (!clase.value && props.sugerida) clase.value = props.sugerida;
  },
  { immediate: true },
);
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="font-semibold">{{ PREGUNTA_DE_CLASE_DE_RECIBO }}</legend>
    <label v-for="opcion in clases" :key="opcion" class="flex cursor-pointer items-center gap-2 text-sm">
      <input v-model="clase" type="radio" name="clase-del-sobrante" :value="opcion" class="size-4 accent-campo-700" />
      {{ NOMBRES_DE_CLASE_DE_RECIBO[opcion] }}
    </label>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ ayuda ?? AYUDA_DE_CLASE_DE_RECIBO }}</p>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </fieldset>
</template>
