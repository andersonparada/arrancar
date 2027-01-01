<script setup lang="ts">
import { useId } from 'vue';
import type { Rinde } from '../../servicios/recetas.api';
import { QUE_SALE } from '../../textos';

/** La primera pregunta de una receta: si da un producto o varios. */
defineProps<{ publicada: boolean }>();
const rinde = defineModel<Rinde>({ required: true });
const grupo = useId();
</script>

<template>
  <fieldset class="space-y-2" :disabled="publicada">
    <legend class="mb-2 font-semibold">¿Qué sale de esta receta?</legend>
    <label
      v-for="(texto, valor) in QUE_SALE"
      :key="valor"
      class="flex cursor-pointer gap-3 rounded-xl p-3 ring-1 ring-tierra-200 has-checked:ring-2 has-checked:ring-campo-600 dark:ring-tierra-700"
    >
      <input v-model="rinde" type="radio" :name="grupo" :value="valor" class="mt-1 accent-campo-700" />
      <span class="flex flex-col">
        <span class="text-sm font-medium">{{ texto.titulo }}</span>
        <span class="text-xs text-tierra-600 dark:text-tierra-300">{{ texto.ayuda }}</span>
      </span>
    </label>
  </fieldset>
</template>
