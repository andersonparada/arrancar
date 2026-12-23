<script setup lang="ts">
import { computed } from 'vue';
import { Info, TriangleAlert } from 'lucide-vue-next';
import {
  CODIGO_DE_ALCANCE_PARCIAL,
  textoDelAvisoDeDeclaracion,
  textosDeAvisosDeDeclaracion,
} from '../../composables/declaraciones/textos-de-declaraciones';
import type { AvisoDeDeclaracion } from '../../servicios/declaraciones.tipos';

/** Lo que el servidor avisa de la declaración y del ISR y, aparte, la nota de por qué no se ven las cifras. */
const props = defineProps<{ avisos: AvisoDeDeclaracion[]; titulo?: string }>();
const nota = computed(() => {
  const aviso = props.avisos.find((a) => a.codigo === CODIGO_DE_ALCANCE_PARCIAL);
  return aviso ? textoDelAvisoDeDeclaracion(aviso) : null;
});
const textos = computed(() =>
  textosDeAvisosDeDeclaracion(props.avisos.filter((a) => a.codigo !== CODIGO_DE_ALCANCE_PARCIAL)),
);
</script>

<template>
  <p v-if="nota" class="flex items-start gap-2 rounded-2xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="note">
    <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    {{ nota }}
  </p>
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
