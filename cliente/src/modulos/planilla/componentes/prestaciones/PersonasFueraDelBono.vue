<script setup lang="ts">
import { RouterLink } from 'vue-router';
import type { PersonaFuera } from '../../servicios/prestaciones.api';

/** Quienes terminaron antes del cierre: no entran en la planilla y se dice qué pasa con lo suyo. */
defineProps<{ personas: PersonaFuera[]; verFicha: boolean }>();
</script>

<template>
  <section class="space-y-2">
    <h2 class="text-lg font-semibold">No entran en la planilla</h2>
    <ul
      class="divide-y divide-tierra-100 rounded-2xl bg-white text-sm ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li v-for="persona in personas" :key="persona.trabajadorId" class="p-4">
        <RouterLink
          v-if="verFicha"
          class="font-medium underline"
          :to="{ name: 'planilla.trabajadores.ficha', params: { trabajadorId: persona.trabajadorId } }"
        >
          {{ persona.nombre }}
        </RouterLink>
        <span v-else class="font-medium">{{ persona.nombre }}</span>
        <span class="block text-tierra-600 dark:text-tierra-300">{{ persona.detalle }}</span>
      </li>
    </ul>
  </section>
</template>
