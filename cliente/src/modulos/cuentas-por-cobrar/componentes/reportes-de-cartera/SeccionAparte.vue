<script setup lang="ts">
import { computed } from 'vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import type { TablaDeCartera } from '../../composables/reportes-de-cartera/tabla-de-cartera';
import TablaDeReporte from './TablaDeCartera.vue';
import TarjetasDeReporte from './TarjetasDeCartera.vue';

/** La sección que no se suma con el resto: su cifra en el título, lo que significa y sus propias columnas. */
const props = defineProps<{ seccion: NonNullable<TablaDeCartera['aparte']>; lineas: string[] }>();
const tabla = computed<TablaDeCartera>(() => ({
  lineas: props.lineas,
  avisos: [],
  totales: [],
  columnas: props.seccion.columnas,
  secciones: [{ titulo: null, filas: props.seccion.filas }],
  resumenes: [],
}));
</script>

<template>
  <section class="space-y-2" :aria-label="seccion.titulo">
    <h2 class="text-sm font-semibold text-tierra-800 dark:text-tierra-100">{{ seccion.titulo }}</h2>
    <NotasDelReporte :notas="seccion.notas" />
    <template v-if="seccion.filas.length">
      <TablaDeReporte :tabla="tabla" :titulo="seccion.titulo" />
      <TarjetasDeReporte :tabla="tabla" :titulo="seccion.titulo" />
    </template>
  </section>
</template>
