<script setup lang="ts">
import { computed } from 'vue';
import { avisoDelFlujo, filasDelFlujo } from '../composables/armado-de-estados';
import { etiquetaDePeriodo } from '../composables/estados-de-pantalla';
import type { FlujoDeEfectivo } from '../servicios/estados.api';
import AvisoDeEstado from './AvisoDeEstado.vue';
import NotasDelEstado from './NotasDelEstado.vue';
import TablaComparativa from './TablaComparativa.vue';

const props = defineProps<{ estado: FlujoDeEfectivo }>();
const filas = computed(() => filasDelFlujo(props.estado));
</script>

<template>
  <AvisoDeEstado :texto="avisoDelFlujo(estado)" />
  <TablaComparativa
    titulo="Flujo de efectivo"
    :filas="filas"
    :columna-actual="etiquetaDePeriodo(estado.desde, estado.hasta)"
    :columna-anterior="etiquetaDePeriodo(estado.desdeAnterior, estado.hastaAnterior)"
  />
  <NotasDelEstado :notas="estado.notas" />
</template>
