<script setup lang="ts">
import type { Pincel } from '../../composables/novedades/edicion-de-novedades';

/** Con qué se marca la celda al tocarla; es un grupo de opciones, así que se elige con las flechas. */
const pincel = defineModel<Pincel>({ required: true });

const OPCIONES: { valor: Pincel; texto: string; atajo: string }[] = [
  { valor: 'dia', texto: 'Día completo', atajo: '1' },
  { valor: 'medio', texto: 'Medio día', atajo: '2' },
  { valor: 'ausencia', texto: 'Faltó', atajo: 'F' },
  { valor: 'borrar', texto: 'Borrar', atajo: 'Supr' },
];
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-medium">Al tocar una celda, marcar</legend>
    <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Marca para las celdas">
      <label
        v-for="opcion in OPCIONES"
        :key="opcion.valor"
        class="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 has-[:checked]:bg-campo-700 has-[:checked]:text-white has-[:checked]:ring-campo-700 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-campo-500 ring-tierra-300 dark:ring-tierra-600"
      >
        <input v-model="pincel" type="radio" name="pincel" :value="opcion.valor" class="sr-only" />
        {{ opcion.texto }}
        <kbd
          class="hidden rounded bg-tierra-100 px-1 text-xs text-tierra-700 sm:inline dark:bg-tierra-700 dark:text-tierra-100"
          >{{ opcion.atajo }}</kbd
        >
      </label>
    </div>
  </fieldset>
</template>
