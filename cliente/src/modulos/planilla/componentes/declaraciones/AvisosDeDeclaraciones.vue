<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import { textosDeAvisosDeDeclaracion } from '../../composables/declaraciones/textos-de-declaraciones';
import type { AvisoDeDeclaracion } from '../../servicios/declaraciones.tipos';

/** Lo que el servidor avisa de la declaración y del ISR. No bloquea: quien actúa decide. */
const props = defineProps<{ avisos: AvisoDeDeclaracion[]; titulo?: string }>();
const textos = computed(() => textosDeAvisosDeDeclaracion(props.avisos));
</script>

<template>
  <section
    v-if="textos.length"
    class="rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
    aria-label="Avisos"
    role="status"
  >
    <h3 class="flex items-center gap-2 text-sm font-semibold">
      <TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
      {{ titulo ?? 'Revise esto' }}
    </h3>
    <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">
      <li v-for="texto in textos" :key="texto">{{ texto }}</li>
    </ul>
  </section>
</template>
