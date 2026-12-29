<script setup lang="ts">
import { CircleX } from 'lucide-vue-next';
import { vistaDeFaltante } from '../../composables/arreglos-del-anio';
import type { Faltante } from '../../servicios/ejercicios.api';
import EnlacesDeArreglo from './EnlacesDeArreglo.vue';

/** Lo que impide cerrar, en palabras y con dónde se arregla; sirve para el año y para el mes. */
defineProps<{ faltantes: Faltante[]; ejercicio: number }>();
</script>

<template>
  <ul class="space-y-2" aria-label="Lo que falta">
    <li
      v-for="vista in faltantes.map((f) => vistaDeFaltante(f, ejercicio))"
      :key="vista.codigo"
      class="flex gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
    >
      <CircleX class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div class="min-w-0 wrap-break-word">
        <p><span class="font-semibold">Falta: </span>{{ vista.texto }}</p>
        <ul v-if="vista.detalles.length" class="list-disc pl-5">
          <li v-for="detalle in vista.detalles" :key="detalle">{{ detalle }}</li>
        </ul>
        <EnlacesDeArreglo :enlaces="vista.enlace ? [vista.enlace] : []" />
      </div>
    </li>
  </ul>
</template>
