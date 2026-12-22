<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PropuestaDeCierre } from '../../servicios/cierres.api';

/** Lo que el cierre le va a hacer al costo del ciclo; solo se ve el dinero que el servidor mandó (`costos.ver`). */
const props = defineProps<{ propuesta: PropuestaDeCierre }>();
const filas = computed(() =>
  [
    { etiqueta: 'Diferencia contra el costo provisional', valor: props.propuesta.diferencia },
    { etiqueta: 'Se ajusta al inventario', valor: props.propuesta.ajustado },
    { etiqueta: 'Deterioro del ciclo', valor: props.propuesta.deterioro },
  ].filter((fila): fila is { etiqueta: string; valor: string } => fila.valor !== null),
);
</script>

<template>
  <dl v-if="filas.length" class="grid gap-3 rounded-lg bg-tierra-50 p-3 text-sm sm:grid-cols-3 dark:bg-tierra-800">
    <div v-for="fila in filas" :key="fila.etiqueta">
      <dt class="text-xs text-tierra-500">{{ fila.etiqueta }}</dt>
      <dd class="font-medium">{{ formatearMonto(fila.valor) }}</dd>
    </div>
  </dl>
</template>
