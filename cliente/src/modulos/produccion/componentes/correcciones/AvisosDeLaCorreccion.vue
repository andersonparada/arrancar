<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import type { AvisoDeCorreccion } from '../../servicios/correcciones.api';

/** Lo que conviene mirar antes de decidir; el texto lo escribe el servidor. */
defineProps<{ avisos: AvisoDeCorreccion[]; impedimento?: string }>();
</script>

<template>
  <div
    v-if="impedimento"
    class="rounded-xl bg-red-100 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200"
    role="alert"
  >
    <p class="font-semibold">Hoy no se puede aprobar</p>
    <p>{{ impedimento }}</p>
  </div>
  <ul
    v-if="avisos.length"
    class="space-y-2 rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/15"
    aria-label="Avisos"
  >
    <li v-for="aviso in avisos" :key="aviso.codigo + aviso.texto" class="flex gap-2">
      <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span class="min-w-0 break-words">{{ aviso.texto }}</span>
    </li>
  </ul>
</template>
