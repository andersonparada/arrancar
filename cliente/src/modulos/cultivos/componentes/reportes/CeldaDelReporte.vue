<script setup lang="ts">
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { textoDeCelda } from '../../composables/reportes/textos-de-celda';
import { esColumnaDeMarcas, marcasDe } from '../../composables/reportes/vista-de-reporte';
import type { CeldaDeReporte, ColumnaDeReporte } from '../../servicios/reportes.api';

/** El contenido de una celda: las marcas salen como etiquetas; una cifra sin calcular, como una raya. */
defineProps<{ columna: ColumnaDeReporte; celda: CeldaDeReporte | undefined }>();
</script>

<template>
  <span v-if="esColumnaDeMarcas(columna)" class="inline-flex flex-wrap gap-1">
    <!-- En pantalla va en un renglón; en papel la columna es angosta y, si se parte, el fondo es un rectángulo. -->
    <InsigniaBase
      v-for="marca in marcasDe(celda)"
      :key="marca"
      tono="trigo"
      class="whitespace-nowrap print:rounded print:whitespace-normal"
      >{{ marca }}</InsigniaBase
    >
  </span>
  <template v-else>{{ textoDeCelda(columna, celda) }}</template>
</template>
