<script setup lang="ts">
import { RouterLink } from 'vue-router';
import type { EnlaceDeArreglo } from '../../composables/arreglos-del-anio';

/** Dónde se arregla algo, uno por renglón; cada uno solo para quien puede abrirlo. */
defineProps<{ enlaces: EnlaceDeArreglo[] }>();
</script>

<template>
  <ul v-if="enlaces.length" class="mt-1 space-y-1">
    <li v-for="enlace in enlaces" :key="enlace.texto" v-permiso="enlace.permiso">
      <RouterLink :to="enlace.ruta" class="font-medium underline underline-offset-2">{{ enlace.texto }}</RouterLink>
    </li>
  </ul>
</template>
