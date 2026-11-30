<script setup lang="ts">
import { computed } from 'vue';
import { avisoDelBalance, filasDelBalance } from '../composables/armado-de-estados';
import { etiquetaDePeriodo } from '../composables/estados-de-pantalla';
import type { BalanceGeneral } from '../servicios/estados.api';
import AvisoDeEstado from './AvisoDeEstado.vue';
import TablaComparativa from './TablaComparativa.vue';

const props = defineProps<{ estado: BalanceGeneral }>();
const filas = computed(() => filasDelBalance(props.estado));
</script>

<template>
  <AvisoDeEstado :texto="avisoDelBalance(estado)" />
  <TablaComparativa
    titulo="Balance general"
    :filas="filas"
    :columna-actual="etiquetaDePeriodo(null, estado.corte)"
    :columna-anterior="etiquetaDePeriodo(null, estado.corteAnterior)"
  />
</template>
