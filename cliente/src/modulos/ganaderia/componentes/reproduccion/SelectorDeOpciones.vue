<script setup lang="ts" generic="T extends string | null">
import type { OpcionDeBoton } from '../../composables/reproduccion/textos-de-reproduccion';

/** Elegir una opción tocando botones grandes (sin desplegable): para el celular en el campo. */
defineProps<{ leyenda: string; nombre: string; opciones: OpcionDeBoton<NonNullable<T>>[]; error?: string }>();
const valor = defineModel<T>({ required: true });
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-sm font-medium text-tierra-700 dark:text-tierra-200">{{ leyenda }}</legend>
    <div class="flex flex-wrap gap-2">
      <label
        v-for="opcion in opciones"
        :key="opcion.valor"
        class="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 ring-1 ring-tierra-300 has-checked:bg-campo-100 has-checked:ring-campo-600 has-focus-visible:ring-2 dark:ring-tierra-600 dark:has-checked:bg-campo-900"
      >
        <input v-model="valor" type="radio" class="accent-campo-600" :name="nombre" :value="opcion.valor" />
        {{ opcion.texto }}
      </label>
    </div>
    <p v-if="error" class="mt-1 text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
