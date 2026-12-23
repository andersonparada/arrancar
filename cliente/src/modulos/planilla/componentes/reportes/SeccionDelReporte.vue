<script setup lang="ts">
import type { SeccionDeReporte } from '../../servicios/reportes-de-planilla.api';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import TablaDeReporteTabular from './TablaDeReporteTabular.vue';

/** Una parte del reporte con su propio título, notas, columnas y, si lo trae, su subtotal. */
defineProps<{ seccion: SeccionDeReporte; sinColumnasVacias: boolean }>();
</script>

<template>
  <section class="space-y-2" :aria-labelledby="`seccion-${seccion.clave}`">
    <h2 :id="`seccion-${seccion.clave}`" class="text-base font-semibold">{{ seccion.titulo }}</h2>
    <NotasDelReporte :notas="seccion.notas" />
    <p v-if="!seccion.filas.length" class="text-sm text-tierra-600 dark:text-tierra-300">Nada que mostrar aquí.</p>
    <TablaDeReporteTabular
      v-else
      :titulo="seccion.titulo"
      :columnas="seccion.columnas"
      :filas="seccion.filas"
      :totales="seccion.totales"
      :sin-columnas-vacias="sinColumnasVacias"
    />
  </section>
</template>
