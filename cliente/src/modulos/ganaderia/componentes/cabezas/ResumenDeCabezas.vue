<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import { nombreDeCategoria } from '../../composables/animales/textos-de-animales';
import { textoDeCabezas } from '../../composables/cabezas/lotes-por-cabezas';
import type { LibroDeLote } from '../../servicios/cabezas.api';

/** Cuántas hay hoy por categoría y la mortalidad acumulada del lote. */
defineProps<{ libro: LibroDeLote }>();
</script>

<template>
  <TarjetaBase class="space-y-2">
    <h2 class="font-semibold">Hoy en el lote</h2>
    <ul v-if="libro.saldos.length" class="flex flex-wrap gap-2">
      <li v-for="s in libro.saldos" :key="s.categoria" class="rounded-xl bg-tierra-100 px-3 py-2 dark:bg-tierra-800">
        {{ nombreDeCategoria(s.categoria) }}: <span class="font-semibold">{{ s.cabezas }}</span>
      </li>
    </ul>
    <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">Sin cabezas.</p>
    <p v-if="libro.mortalidad.porcentaje !== null" class="text-sm text-tierra-600 dark:text-tierra-300">
      Mortalidad: {{ textoDeCabezas(libro.mortalidad.muertes) }} de {{ libro.mortalidad.entradas }} que entraron ({{
        formatearCantidad(libro.mortalidad.porcentaje, '%', 2)
      }}).
    </p>
    <p
      v-if="libro.mortalidadDeLactancia && libro.mortalidadDeLactancia.porcentaje !== null"
      class="text-sm text-tierra-600 dark:text-tierra-300"
    >
      Mortalidad de lechones: {{ libro.mortalidadDeLactancia.muertes }} de
      {{ libro.mortalidadDeLactancia.entradas }} ({{
        formatearCantidad(libro.mortalidadDeLactancia.porcentaje, '%', 2)
      }}).
    </p>
  </TarjetaBase>
</template>
