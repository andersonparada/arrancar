<script setup lang="ts">
import { useId } from 'vue';
import { NOMBRES_DE_FORMA } from '../../composables/labores/opciones-de-labor';
import type { FormaDePagoDeLabor } from '../../servicios/labores.tipos';

/** Tres botones grandes: por día, por hora o a destajo. Con el teclado se cambia con las flechas. */
const elegida = defineModel<FormaDePagoDeLabor>({ required: true });
const nombre = useId();
const formas = Object.entries(NOMBRES_DE_FORMA) as [FormaDePagoDeLabor, string][];
</script>

<template>
  <fieldset>
    <legend class="mb-1.5 text-sm font-medium text-tierra-700 dark:text-tierra-200">Se paga</legend>
    <div class="grid grid-cols-3 gap-2">
      <label
        v-for="[valor, texto] in formas"
        :key="valor"
        class="cursor-pointer rounded-lg px-2 py-3 text-center text-sm font-medium ring-1 ring-tierra-200 has-checked:bg-campo-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-campo-500 dark:ring-tierra-700"
      >
        <input v-model="elegida" type="radio" :name="nombre" :value="valor" class="sr-only" />
        {{ texto }}
      </label>
    </div>
  </fieldset>
</template>
