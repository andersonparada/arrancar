<script setup lang="ts">
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { ElementoConEnlace } from '../../composables/salidas/enlaces-de-salidas';

/** Una lista corta de registros con su enlace (los animales de una compra, las bajas de una venta). */
defineProps<{ titulo: string; elementos: ElementoConEnlace[]; vacio: string }>();
</script>

<template>
  <TarjetaBase>
    <h2 class="mb-2 font-semibold">{{ titulo }} ({{ elementos.length }})</h2>
    <p v-if="!elementos.length" class="text-sm text-tierra-500">{{ vacio }}</p>
    <ul v-else class="max-h-80 divide-y divide-tierra-200 overflow-y-auto dark:divide-tierra-700">
      <li v-for="elemento in elementos" :key="elemento.clave" class="py-2">
        <RouterLink
          v-if="elemento.destino"
          :to="elemento.destino"
          class="font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-600 dark:text-campo-300"
        >
          {{ elemento.texto }}
        </RouterLink>
        <span v-else class="font-medium">{{ elemento.texto }}</span>
        <span class="ml-2 text-sm text-tierra-600 dark:text-tierra-300">{{ elemento.detalle }}</span>
      </li>
    </ul>
  </TarjetaBase>
</template>
