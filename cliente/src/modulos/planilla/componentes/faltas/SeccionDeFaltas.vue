<script setup lang="ts">
import { fechaConDias } from '../../composables/faltas/justificacion-de-falta';
import { usarFaltasDeLaPersona } from '../../composables/faltas/usar-faltas-de-la-persona';
import BotonDeJustificar from './BotonDeJustificar.vue';
import VentanaDeJustificacion from './VentanaDeJustificacion.vue';

/** Las faltas sin justificar en la ficha de la persona; sin ninguna, la sección no sale. */
const props = defineProps<{ trabajadorId: string; nombre: string }>();
const { faltas, justificacion } = usarFaltasDeLaPersona(props.trabajadorId);
</script>

<template>
  <section v-if="faltas.length || justificacion.abierta.value" class="space-y-3" aria-label="Faltas sin justificar">
    <h2 class="text-base font-semibold">Faltas sin justificar (últimos seis meses)</h2>
    <ul
      class="divide-y divide-tierra-100 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li v-for="falta in faltas" :key="falta.id" class="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
        <span>{{ fechaConDias(falta) }}</span>
        <BotonDeJustificar :falta="falta" :nombre="nombre" @justificar="justificacion.abrir(falta, nombre)" />
      </li>
    </ul>
    <VentanaDeJustificacion :justificacion="justificacion" />
  </section>
</template>
