<script setup lang="ts">
import { textoDeLasQueNoVe } from '../../composables/jornadas/textos-de-las-altas';

/** Lo que conviene leer antes de guardar el reparto. */
defineProps<{ avisos: string[]; noVe: number }>();
</script>

<template>
  <div v-if="avisos.length || noVe" class="space-y-2" role="status">
    <p v-for="aviso in avisos" :key="aviso" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      {{ aviso }}
    </p>
    <p v-if="noVe" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      Este reparto tiene {{ textoDeLasQueNoVe(noVe) }}
    </p>
  </div>
</template>
