<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { repartirNotas } from '../../composables/reportes/vista-de-reporte';
import type { ReporteDeCultivos } from '../../servicios/reportes.api';
import AvisosDelReporte from './AvisosDelReporte.vue';
import SeccionDeCultivos from './SeccionDeCultivos.vue';
import TablaDelReporte from './TablaDelReporte.vue';

/**
 * El reporte que mandó el servidor: encabezado de papel, avisos (siempre, también sin datos), la tabla con sus
 * totales, las secciones aparte y, al final, cómo leer las cifras.
 */
const props = defineProps<{ reporte: ReporteDeCultivos }>();
const notas = computed(() => repartirNotas(props.reporte.notas));
const sinDatos = computed(() => !props.reporte.filas.length && !props.reporte.secciones.some((s) => s.filas.length));
const lineas = computed(() => [
  ...(props.reporte.ciclo ? [`Ciclo: ${props.reporte.ciclo.nombre}`] : []),
  `Período: ${formatearFecha(props.reporte.desde)} al ${formatearFecha(props.reporte.hasta)}`,
]);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoDeImpresion :titulo="reporte.titulo" :lineas="lineas" />
    <AvisosDelReporte :avisos="notas.avisos" />
    <EstadoVacio
      v-if="sinDatos"
      :icono="FileSearch"
      titulo="No hay datos en este período"
      descripcion="Pruebe con otras fechas. Solo sale lo vigente de las localidades y bodegas a las que usted tiene acceso."
    />
    <TablaDelReporte
      v-else-if="reporte.filas.length"
      :titulo="reporte.titulo"
      :columnas="reporte.columnas"
      :datos="reporte"
    />
    <SeccionDeCultivos v-for="seccion in reporte.secciones" :key="seccion.clave" :seccion="seccion" />
    <NotasDelReporte :notas="notas.explicaciones" />
  </div>
</template>
