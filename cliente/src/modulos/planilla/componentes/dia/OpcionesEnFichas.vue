<script setup lang="ts">
import { useId } from 'vue';

/** Elegir una de pocas opciones de un toque: radios de verdad (flechas y lector de pantalla), con forma de fichas. */
defineProps<{ titulo: string; opciones: { valor: string; texto: string }[] }>();
/** `undefined`: todavía no se ha elegido. */
const modelo = defineModel<string | undefined>({ required: true });
const nombre = useId();
</script>

<template>
  <fieldset class="min-w-0">
    <legend class="mb-1 text-sm font-medium text-tierra-700 dark:text-tierra-200">{{ titulo }}</legend>
    <div class="flex flex-wrap gap-2">
      <label v-for="opcion in opciones" :key="opcion.valor" class="max-w-full">
        <input v-model="modelo" type="radio" :name="nombre" :value="opcion.valor" class="peer sr-only" />
        <span
          class="flex min-h-11 cursor-pointer items-center rounded-xl bg-white px-3 py-2 text-sm font-medium break-words ring-1 ring-tierra-300 peer-checked:bg-campo-700 peer-checked:text-white peer-checked:ring-campo-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-campo-500 peer-disabled:cursor-default peer-disabled:opacity-60 dark:bg-tierra-800 dark:ring-tierra-600 dark:peer-checked:bg-campo-600"
        >
          {{ opcion.texto }}
        </span>
      </label>
    </div>
  </fieldset>
</template>
