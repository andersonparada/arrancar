<script setup lang="ts">
import { computed } from 'vue';
import { FileSearch } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { sinDatos } from '../../composables/reportes/celdas-de-reporte';
import type { ReporteDeProduccion } from '../../servicios/reportes.api';
import TablaDelReporte from './TablaDelReporte.vue';

/** El reporte que mandó el servidor: encabezado de papel, sus tablas y cómo leerlas. */
const props = defineProps<{ reporte: ReporteDeProduccion }>();
const lineas = computed(() => [
  `Período: ${formatearFecha(props.reporte.desde)} al ${formatearFecha(props.reporte.hasta)}`,
]);
const vacio = computed(() => sinDatos(props.reporte));
</script>

<template>
  <div class="space-y-4">
    <EncabezadoDeImpresion :titulo="reporte.titulo" :lineas="lineas" />
    <NotasDelReporte :notas="reporte.notas" />
    <EstadoVacio
      v-if="vacio"
      :icono="FileSearch"
      titulo="No hay datos en este período"
      descripcion="Entre esas fechas no hay nada que mostrar. Solo sale lo de las bodegas que usted tiene asignadas."
    />
    <template v-else>
      <TablaDelReporte v-if="reporte.filas.length" :titulo="reporte.titulo" :datos="reporte" />
      <section v-for="seccion in reporte.secciones" :key="seccion.clave" class="space-y-2">
        <h2 class="text-base font-semibold">{{ seccion.titulo }}</h2>
        <TablaDelReporte :titulo="seccion.titulo" :datos="seccion" />
      </section>
    </template>
  </div>
</template>
