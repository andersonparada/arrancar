<script setup lang="ts">
import { NOMBRES_DE_CLASE_DE_RECIBO } from '../../composables/pagos-en-caja/textos-del-pago';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';

/** Cuando sobra dinero y no se puede saber de qué es: en qué recibo queda. */
defineProps<{ error?: string }>();
const clase = defineModel<ClaseDeRecibo | null>({ required: true });
const clases = Object.keys(NOMBRES_DE_CLASE_DE_RECIBO) as ClaseDeRecibo[];
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="font-semibold">El dinero que sobra, ¿de qué es?</legend>
    <label v-for="opcion in clases" :key="opcion" class="flex cursor-pointer items-center gap-2 text-sm">
      <input v-model="clase" type="radio" name="clase-del-sobrante" :value="opcion" class="size-4 accent-campo-700" />
      {{ NOMBRES_DE_CLASE_DE_RECIBO[opcion] }}
    </label>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </fieldset>
</template>
