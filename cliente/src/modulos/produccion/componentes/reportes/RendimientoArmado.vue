<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { resumenDeRendimiento } from '../../composables/reportes/resumen-de-rendimiento';
import type { ReporteDeProduccion } from '../../servicios/reportes.api';
import ResumenDeRendimiento from './ResumenDeRendimiento.vue';
import SeccionPlegable from './SeccionPlegable.vue';
import TablaDelReporte from './TablaDelReporte.vue';
import TarjetasDeRendimiento from './TarjetasDeRendimiento.vue';

/** Primero el vistazo, luego lote por lote y al final el detalle, que se abre al pedirlo. */
const props = defineProps<{ reporte: ReporteDeProduccion }>();
const lineas = computed(() => [
  `Período: ${formatearFecha(props.reporte.desde)} al ${formatearFecha(props.reporte.hasta)}`,
]);
/** Sin filas pero con recetas en el período: es el filtro de receta el que no deja ver nada. */
const vacio = computed(() =>
  props.reporte.recetas?.length
    ? {
        titulo: 'Esa receta no tiene lotes entre esas fechas',
        descripcion: 'Hay lotes de otras recetas: elija «Todas las recetas» o amplíe el período.',
      }
    : {
        titulo: 'No hay lotes que comparar entre esas fechas',
        descripcion:
          'Aquí salen los lotes de recetas que dan varios productos. Elija un período más amplio o anote uno en «Hice un lote».',
      },
);
const resumen = computed(() => resumenDeRendimiento(props.reporte.filas));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoDeImpresion :titulo="reporte.titulo" :lineas="lineas" />
    <EstadoVacio v-if="!reporte.filas.length" :icono="FileSearch" v-bind="vacio" />
    <template v-else>
      <ResumenDeRendimiento :resumen="resumen" />
      <h2 class="text-base font-semibold">Lote por lote</h2>
      <TarjetasDeRendimiento :columnas="reporte.columnas" :filas="reporte.filas" :totales="reporte.totales" />
      <TablaDelReporte titulo="Lote por lote" :datos="reporte" sin-tarjetas />
      <SeccionPlegable v-for="seccion in reporte.secciones" :key="seccion.clave" :titulo="seccion.titulo">
        <TablaDelReporte :titulo="seccion.titulo" :datos="seccion" />
      </SeccionPlegable>
    </template>
    <NotasDelReporte :notas="reporte.notas" />
  </div>
</template>
