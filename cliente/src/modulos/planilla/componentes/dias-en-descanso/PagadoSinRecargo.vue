<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  comoSePaga,
  pagadoDeMenos,
  textoDeLoQueFalto,
  type PanelDeAsuetos,
} from '../../composables/dias-en-descanso/pagado-de-menos';

/** Lo aprobado no se recalcula: se avisa lo pagado de menos y se ofrece la complementaria, que nunca se crea sola. */
const props = defineProps<{ panel: PanelDeAsuetos }>();
const filas = computed(() =>
  pagadoDeMenos(props.panel).map((fila) => ({ ...fila, texto: textoDeLoQueFalto(fila, formatearMonto) })),
);
</script>

<template>
  <section class="space-y-2 rounded-xl bg-amber-100 p-3 text-sm dark:bg-amber-900/40" role="status">
    <h3 class="font-medium">Se pagó de menos en asueto o descanso</h3>
    <ul class="space-y-1">
      <li v-for="fila in filas" :key="fila.trabajadorId">
        {{ fila.nombre }}<template v-if="fila.texto">: {{ fila.texto }}</template>
      </li>
    </ul>
    <p>{{ comoSePaga(panel).join(' ') }}</p>
  </section>
</template>
