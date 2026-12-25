<script setup lang="ts">
import { computed, ref } from 'vue';
import { FileSearch } from 'lucide-vue-next';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { cuantasColumnasVacias, etiquetaDeOcultar } from '../../composables/reportes/edicion-de-reportes';
import type { ReporteTabular } from '../../servicios/reportes-de-planilla.api';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import SeccionDelReporte from './SeccionDelReporte.vue';
import TablaDeReporteTabular from './TablaDeReporteTabular.vue';

/**
 * El reporte que mandó el servidor: encabezado de papel, notas (siempre, también sin datos), la tabla con sus totales
 * y las secciones aparte. Si hay columnas sin datos se ofrece ocultarlas, para leer mejor un reporte ancho.
 */
const props = defineProps<{ reporte: ReporteTabular }>();
const sinColumnasVacias = ref(false);
const columnasVacias = computed(() =>
  props.reporte.filas.length ? cuantasColumnasVacias(props.reporte.columnas, props.reporte.filas) : 0,
);
const sinDatos = computed(() => !props.reporte.filas.length && !props.reporte.secciones.some((s) => s.filas.length));
const lineasDeImpresion = computed(() => [
  `Período: ${formatearFecha(props.reporte.desde)} al ${formatearFecha(props.reporte.hasta)}`,
]);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoDeImpresion :titulo="reporte.titulo" :lineas="lineasDeImpresion" />
    <NotasDelReporte :notas="reporte.notas" />
    <EstadoVacio
      v-if="sinDatos"
      :icono="FileSearch"
      titulo="No hay datos en este período"
      descripcion="Pruebe con otras fechas. Las notas de arriba dicen qué entra en el reporte, y solo sale lo que su acceso le permite ver."
    />
    <template v-else>
      <div v-if="columnasVacias" class="print:hidden">
        <CampoInterruptor v-model="sinColumnasVacias" :etiqueta="etiquetaDeOcultar(columnasVacias)" />
      </div>
      <TablaDeReporteTabular
        v-if="reporte.filas.length"
        :titulo="reporte.titulo"
        :columnas="reporte.columnas"
        :filas="reporte.filas"
        :totales="reporte.totales"
        :sin-columnas-vacias="sinColumnasVacias"
      />
      <SeccionDelReporte
        v-for="seccion in reporte.secciones"
        :key="seccion.clave"
        :seccion="seccion"
        :sin-columnas-vacias="sinColumnasVacias"
      />
    </template>
  </div>
</template>
