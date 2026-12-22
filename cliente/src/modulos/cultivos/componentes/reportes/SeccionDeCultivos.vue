<script setup lang="ts">
import { computed, useId } from 'vue';
import NotasDelReporte from '@/modulos/core/componentes/reportes/NotasDelReporte.vue';
import { repartirNotas } from '../../composables/reportes/vista-de-reporte';
import type { SeccionDeReporte } from '../../servicios/reportes.api';
import AvisosDelReporte from './AvisosDelReporte.vue';
import TablaDelReporte from './TablaDelReporte.vue';

/** Una parte del reporte con su título, avisos, tabla y explicaciones. Sin filas, los avisos dicen por qué. */
const props = defineProps<{ seccion: SeccionDeReporte }>();
const id = useId();
const notas = computed(() => repartirNotas(props.seccion.notas));
</script>

<template>
  <section class="space-y-2" :aria-labelledby="id">
    <h2 :id="id" class="text-base font-semibold">{{ seccion.titulo }}</h2>
    <AvisosDelReporte :avisos="notas.avisos" />
    <TablaDelReporte
      v-if="seccion.filas.length"
      :titulo="seccion.titulo"
      :columnas="seccion.columnas"
      :datos="seccion"
    />
    <p v-else-if="!notas.avisos.length" class="text-sm text-tierra-600 dark:text-tierra-300">
      Nada que mostrar en este período.
    </p>
    <NotasDelReporte :notas="notas.explicaciones" />
  </section>
</template>
