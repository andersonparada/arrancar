<script setup lang="ts">
import { METODOS_DE_PESAJE } from '../../composables/pesos/captura-de-manga';
import type { MetodoDePesaje } from '../../servicios/pesajes.api';

/** Cómo se pesó: báscula, cinta o estimado. Botones grandes, sin desplegable. */
const metodo = defineModel<MetodoDePesaje>({ required: true });
defineProps<{ nombre: string }>();
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-sm font-medium text-tierra-700 dark:text-tierra-200">Cómo se pesó</legend>
    <div class="flex flex-wrap gap-2">
      <label
        v-for="opcion in METODOS_DE_PESAJE"
        :key="opcion.valor"
        class="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 ring-1 ring-tierra-300 has-checked:bg-campo-100 has-checked:ring-campo-600 has-focus-visible:ring-2 dark:ring-tierra-600 dark:has-checked:bg-campo-900"
      >
        <input v-model="metodo" type="radio" class="accent-campo-600" :name="nombre" :value="opcion.valor" />
        {{ opcion.texto }}
      </label>
    </div>
  </fieldset>
</template>
