<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { deCentavos, signoDelResultado } from '../../composables/diferencial/etiquetas-del-diferencial';

/**
 * Un monto en quetzales con su signo a la vista: ganancia en verde y pérdida en rojo, pero además con texto para
 * lectores de pantalla y para papel en blanco y negro (el color nunca es la única señal).
 */
const props = defineProps<{ centavos: number }>();
const signo = computed(() => signoDelResultado(props.centavos));
const clases = computed(() => ({
  'text-campo-700 dark:text-campo-300': signo.value === 'ganancia',
  'text-red-700 dark:text-red-400': signo.value === 'perdida',
}));
const aviso = computed(() => ({ ganancia: ' (ganancia)', perdida: ' (pérdida)', neutro: '' })[signo.value]);
</script>

<template>
  <span class="tabular-nums" :class="clases"
    >{{ formatearMonto(deCentavos(centavos))
    }}<span class="sr-only print:not-sr-only print:text-xs">{{ aviso }}</span></span
  >
</template>
