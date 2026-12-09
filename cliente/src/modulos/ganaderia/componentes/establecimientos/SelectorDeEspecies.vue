<script setup lang="ts">
import { conEspecie, NOMBRES_DE_ESPECIE, type Especie } from '../../composables/especies';

/** Las especies que se crían en el establecimiento: una casilla por cada una de las que se pueden elegir. */
defineProps<{ disponibles: Especie[]; error?: string }>();
const modelo = defineModel<Especie[]>({ required: true });
</script>

<template>
  <fieldset>
    <legend class="mb-1 text-sm font-medium text-tierra-800 dark:text-tierra-100">Especies que se crían</legend>
    <ul
      class="divide-y divide-tierra-100 rounded-lg ring-1 ring-tierra-200 dark:divide-tierra-800 dark:ring-tierra-700"
    >
      <li v-for="especie in disponibles" :key="especie">
        <label class="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2">
          <input
            type="checkbox"
            class="size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
            :checked="modelo.includes(especie)"
            @change="modelo = conEspecie(modelo, especie, ($event.target as HTMLInputElement).checked)"
          />
          <span>{{ NOMBRES_DE_ESPECIE[especie] }}</span>
        </label>
      </li>
    </ul>
    <p v-if="error" class="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
