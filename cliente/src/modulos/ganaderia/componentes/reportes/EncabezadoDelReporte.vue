<script setup lang="ts">
import { Info } from 'lucide-vue-next';
import EncabezadoDeImpresion from '@/modulos/core/componentes/reportes/EncabezadoDeImpresion.vue';
import TotalesDelReporte from '@/modulos/core/componentes/reportes/TotalesDelReporte.vue';
import type { VistaDeReporte } from '../../composables/reportes/vista-de-reporte';

/**
 * Lo que dice el reporte antes de sus tablas: el encabezado de papel (empresa, título y filtros), los avisos que
 * ayudan a leerlo bien y las cifras de arriba. Los avisos también salen al imprimir: no se pierden en el papel.
 */
defineProps<{ titulo: string; lineas: string[]; vista: VistaDeReporte }>();
</script>

<template>
  <div class="space-y-3">
    <EncabezadoDeImpresion :titulo="titulo" :lineas="lineas" />
    <ul
      v-if="lineas.length"
      class="flex flex-wrap gap-x-6 gap-y-1 text-sm print:hidden"
      aria-label="Filtros del reporte"
    >
      <li v-for="linea in lineas" :key="linea" class="text-tierra-600 dark:text-tierra-300">{{ linea }}</li>
    </ul>
    <ul v-if="vista.avisos.length" class="space-y-2" aria-label="Avisos del reporte">
      <li
        v-for="aviso in vista.avisos"
        :key="aviso"
        class="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-800 print:bg-transparent"
      >
        <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ aviso }}</span>
      </li>
    </ul>
    <TotalesDelReporte
      v-if="vista.cifras.length"
      :titulo="`Cifras de ${titulo}`"
      :totales="vista.cifras.map(({ etiqueta, valor, destacada }) => ({ etiqueta, valor, destacado: destacada }))"
    />
  </div>
</template>
