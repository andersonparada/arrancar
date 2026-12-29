<script setup lang="ts">
import { etiquetaDePeriodo } from '../composables/estados-de-pantalla';
import type { EstadoDeResultados } from '../servicios/estados.api';
import NotasDelEstado from './NotasDelEstado.vue';
import TablaComparativa from './TablaComparativa.vue';

defineProps<{ estado: EstadoDeResultados }>();
</script>

<template>
  <TablaComparativa
    titulo="Estado de resultados"
    :filas="estado.renglones"
    :columna-actual="etiquetaDePeriodo(estado.desde, estado.hasta)"
    :columna-anterior="etiquetaDePeriodo(estado.desdeAnterior, estado.hastaAnterior)"
  />
  <NotasDelEstado :notas="estado.notas" />
</template>
