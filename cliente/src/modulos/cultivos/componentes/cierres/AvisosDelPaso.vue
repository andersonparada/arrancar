<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';

/** Las recomendaciones del servidor tras un paso (o antes de él): se leen completas y no impiden seguir. */
defineProps<{ avisos: ReadonlyArray<{ codigo: string; mensaje: string }>; titulo?: string }>();
</script>

<template>
  <section
    v-if="avisos.length"
    class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    role="status"
    :aria-label="titulo ?? 'Avisos'"
  >
    <h3 v-if="titulo" class="font-medium">{{ titulo }}</h3>
    <ul class="space-y-2" :class="{ 'mt-1': titulo }">
      <li v-for="aviso in avisos" :key="aviso.codigo + aviso.mensaje" class="flex items-start gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{{ aviso.mensaje }}</span>
      </li>
    </ul>
  </section>
</template>
