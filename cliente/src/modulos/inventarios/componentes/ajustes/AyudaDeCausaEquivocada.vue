<script setup lang="ts">
import { computed } from 'vue';
import { pasosDeCausaEquivocada } from '../../composables/ajustes/textos-de-ajuste';
import type { Ajuste } from '../../servicios/ajustes.api';

/** Cómo arreglar la causa de un faltante ya aprobado, que no se puede cambiar en la línea. */
const props = defineProps<{ ajuste: Ajuste }>();
const aplica = computed(
  () => props.ajuste.estado === 'aprobado' && props.ajuste.lineas.some((linea) => linea.cantidad.startsWith('-')),
);
</script>

<template>
  <details v-if="aplica" class="text-sm print:hidden">
    <summary class="cursor-pointer font-medium text-campo-700 dark:text-campo-300">
      ¿Quedó equivocada la causa de un faltante?
    </summary>
    <p class="mt-2">La causa de un faltante aprobado no se puede cambiar. Haga así:</p>
    <ul class="mt-1 list-disc space-y-1 pl-5">
      <li v-for="paso in pasosDeCausaEquivocada(ajuste.generaDebitoFiscal)" :key="paso">{{ paso }}</li>
    </ul>
  </details>
</template>
