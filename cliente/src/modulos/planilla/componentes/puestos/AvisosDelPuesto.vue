<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import type { AvisoDePuesto } from '../../servicios/puestos.api';

/** Lo que conviene saber del puesto; no impide guardarlo ni usarlo. */
defineProps<{ avisos: AvisoDePuesto[] }>();
</script>

<template>
  <section
    v-if="avisos.length"
    class="rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
    aria-label="Avisos del puesto"
  >
    <ul class="space-y-2 text-sm">
      <li v-for="aviso in avisos" :key="aviso.codigo" class="flex gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ aviso.mensaje }}</span>
      </li>
    </ul>
  </section>
</template>
