<script setup lang="ts">
import { computed } from 'vue';
import { Info } from 'lucide-vue-next';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { encabezadoLegible, lineasDeEncabezado } from '../../composables/reportes/bloques-de-reporte';
import type { ReporteDeInventarios } from '../../servicios/reportes.api';

/** Lo que dice el reporte antes de sus filas: encabezado (en papel, con la empresa), avisos y, al imprimir, las firmas. */
const props = defineProps<{ reporte: ReporteDeInventarios }>();
const encabezado = computed(() => encabezadoLegible(props.reporte.encabezado, formatearFecha));
</script>

<template>
  <div>
    <EncabezadoDeImpresion :titulo="reporte.titulo" :lineas="lineasDeEncabezado(encabezado)" />
    <dl v-if="encabezado.length" class="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm print:hidden">
      <div v-for="linea in encabezado" :key="linea.etiqueta" class="flex gap-1.5">
        <dt class="text-tierra-500 dark:text-tierra-300">{{ linea.etiqueta }}:</dt>
        <dd class="font-medium">{{ linea.valor }}</dd>
      </div>
    </dl>
    <ul v-if="reporte.avisos.length" class="mb-3 space-y-2" aria-label="Avisos del reporte">
      <li
        v-for="aviso in reporte.avisos"
        :key="aviso"
        class="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </li>
    </ul>
  </div>
</template>
