<script setup lang="ts">
import type { Frecuencia } from '../../composables/presupuestos/captura';

const modelo = defineModel<Frecuencia>({ required: true });
const OPCIONES: { valor: Frecuencia; texto: string }[] = [
  { valor: 'cada_mes', texto: 'Cada mes' },
  { valor: 'una_vez', texto: 'Una vez' },
];
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-sm font-medium text-tierra-700 dark:text-tierra-200">¿Cuándo?</legend>
    <div class="grid grid-cols-2 gap-2">
      <label
        v-for="opcion in OPCIONES"
        :key="opcion.valor"
        class="cursor-pointer rounded-lg px-3 py-2.5 text-center text-sm font-medium ring-1 has-focus-visible:outline-2 has-focus-visible:outline-campo-500"
        :class="
          modelo === opcion.valor
            ? 'bg-campo-700 text-white ring-campo-700 dark:bg-campo-600 dark:ring-campo-600'
            : 'bg-white ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700'
        "
      >
        <input v-model="modelo" type="radio" name="frecuencia" :value="opcion.valor" class="sr-only" />
        {{ opcion.texto }}
      </label>
    </div>
  </fieldset>
</template>
