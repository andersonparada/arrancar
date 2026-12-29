<script setup lang="ts">
import { computed } from 'vue';
import { etiquetaDePeriodo, filasDeResultados } from '../composables/estados-de-pantalla';
import type { EstadoDeResultados } from '../servicios/estados.api';
import NotasDelEstado from './NotasDelEstado.vue';
import TablaComparativa from './TablaComparativa.vue';

const props = defineProps<{ estado: EstadoDeResultados }>();
const filas = computed(() => filasDeResultados(props.estado.secciones, props.estado.utilidades));
</script>

<template>
  <TablaComparativa
    titulo="Estado de resultados"
    :filas="filas"
    :columna-actual="etiquetaDePeriodo(estado.desde, estado.hasta)"
    :columna-anterior="etiquetaDePeriodo(estado.desdeAnterior, estado.hastaAnterior)"
  />
  <NotasDelEstado :notas="estado.notas" />
</template>
