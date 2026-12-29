<script setup lang="ts">
import { avisoDelBalance } from '../composables/armado-de-estados';
import { etiquetaDePeriodo } from '../composables/estados-de-pantalla';
import type { BalanceGeneral } from '../servicios/estados.api';
import AvisoDeEstado from './AvisoDeEstado.vue';
import NotasDelEstado from './NotasDelEstado.vue';
import TablaComparativa from './TablaComparativa.vue';

defineProps<{ estado: BalanceGeneral }>();
</script>

<template>
  <AvisoDeEstado :texto="avisoDelBalance(estado)" />
  <TablaComparativa
    titulo="Balance general"
    :filas="estado.renglones"
    :columna-actual="etiquetaDePeriodo(null, estado.corte)"
    :columna-anterior="etiquetaDePeriodo(null, estado.corteAnterior)"
  />
  <NotasDelEstado :notas="estado.notas" />
</template>
