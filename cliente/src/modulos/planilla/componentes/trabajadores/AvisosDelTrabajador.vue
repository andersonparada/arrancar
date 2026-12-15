<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { textoDeAviso } from '../../composables/trabajadores/opciones-de-trabajador';

/** Lo que el servidor avisa de la persona (faltan datos, IGSS, contrato…); no impide nada. */
defineProps<{ avisos: string[] }>();
</script>

<template>
  <section
    v-if="avisos.length"
    class="rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
    aria-label="Avisos del trabajador"
  >
    <ul class="space-y-2 text-sm">
      <li v-for="aviso in avisos" :key="aviso" class="flex gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ textoDeAviso(aviso) }}</span>
      </li>
    </ul>
  </section>
</template>
