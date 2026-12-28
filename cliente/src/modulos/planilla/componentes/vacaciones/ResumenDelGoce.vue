<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import {
  avisosQueSeVen,
  filasDelGoce,
  textoDeLosCruces,
  textoDelPago,
} from '../../composables/vacaciones/textos-del-goce';
import type { GoceCalculado, PagoDeVacaciones } from '../../servicios/vacaciones.api';

/**
 * La cuenta del goce en palabras de todos los días: fechas, días, lo que se paga y lo que conviene mirar. En el celular
 * lo que se paga y los avisos van junto a los botones (`ResumenAntesDeGuardar`).
 */
const props = defineProps<{ goce: GoceCalculado; pago: PagoDeVacaciones }>();

const filas = computed(() => filasDelGoce(props.goce));
const dinero = computed(() => textoDelPago(props.goce.pago, props.pago));
const cruces = computed(() => textoDeLosCruces(props.goce));
const avisos = computed(() => avisosQueSeVen(props.goce, props.pago));
</script>

<template>
  <div class="space-y-3">
    <dl class="grid gap-x-4 gap-y-1 rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-700/40">
      <div v-for="fila in filas" :key="fila.etiqueta" class="flex justify-between gap-3">
        <dt class="text-tierra-600 dark:text-tierra-300">{{ fila.etiqueta }}</dt>
        <dd class="text-right font-medium">{{ fila.valor }}</dd>
      </div>
      <div v-if="dinero" class="flex justify-between gap-3 max-sm:hidden">
        <dt class="text-tierra-600 dark:text-tierra-300">Se le paga</dt>
        <dd class="text-right font-medium tabular-nums">{{ dinero }}</dd>
      </div>
    </dl>
    <p v-if="cruces" class="text-sm text-red-700 max-sm:hidden dark:text-red-300" role="alert">{{ cruces }}</p>
    <ul
      v-if="avisos.length"
      class="space-y-1 rounded-xl bg-trigo-300/30 p-3 text-sm max-sm:hidden dark:bg-trigo-500/10"
    >
      <li v-for="aviso in avisos" :key="aviso" class="flex gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </li>
    </ul>
  </div>
</template>
