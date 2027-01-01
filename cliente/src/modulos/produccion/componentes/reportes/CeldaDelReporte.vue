<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { textoDeCelda } from '../../composables/reportes/celdas-de-reporte';
import { tonoDe } from '../../composables/reportes/resumen-de-rendimiento';
import type { ColumnaDeReporte, FilaDeReporte } from '../../servicios/reportes.api';

/** Una celda: el número de lote lleva a su ficha y el resultado frente a lo normal se resalta. */
const props = defineProps<{ columna: ColumnaDeReporte; celdas: FilaDeReporte }>();
const sesion = usarSesion();
const texto = computed(() => textoDeCelda(props.columna, props.celdas[props.columna.clave]));
const aLaFicha = computed(
  () => props.columna.clave === 'lote' && !!props.celdas.ordenId && sesion.puede('produccion.ordenes.ver'),
);
const resaltado = computed(() => props.columna.clave === 'resultado' && !!props.celdas.semaforo);
</script>

<template>
  <RouterLink
    v-if="aLaFicha"
    :to="{ name: 'produccion.lotes.ficha', params: { ordenId: String(celdas.ordenId) } }"
    class="inline-block min-w-8 py-1 font-medium underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-campo-500 print:no-underline"
    :aria-label="`Ver el lote ${texto}`"
    >{{ texto }}</RouterLink
  >
  <InsigniaBase v-else-if="resaltado" :tono="tonoDe(celdas)">{{ texto }}</InsigniaBase>
  <template v-else>{{ texto }}</template>
</template>
