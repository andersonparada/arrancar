<script setup lang="ts">
import { useId } from 'vue';
import type { EdicionDeResto } from '../../composables/recepciones/edicion-de-resto';
import { CAUSAS_DE_RESTO, ES_COSTO } from '../../composables/recepciones/textos-de-resto';

/** Por qué no llegará, cuando no hay nota de crédito; la merma normal lleva a registrar un costo adicional. */
defineProps<{ error?: string }>();
const edicion = defineModel<EdicionDeResto>({ required: true });
const emit = defineEmits<{ irAlCosto: [] }>();
const id = useId();
</script>

<template>
  <fieldset class="space-y-1" :aria-describedby="error ? `${id}-error` : undefined">
    <legend class="text-sm font-medium">Por qué no llegará <span class="text-red-600">*</span></legend>
    <label v-for="causa in edicion.causas" :key="causa" class="flex cursor-pointer gap-3 py-1.5">
      <input v-model="edicion.causa" type="radio" :name="id" :value="causa" class="mt-0.5 size-5 shrink-0" />
      <span class="text-sm">
        <span class="block font-medium">{{ CAUSAS_DE_RESTO[causa].etiqueta }}</span>
        <span class="block text-tierra-600 dark:text-tierra-300">{{ CAUSAS_DE_RESTO[causa].ayuda }}</span>
      </span>
    </label>
    <p v-if="error" :id="`${id}-error`" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </fieldset>
  <div v-if="edicion.puedeSerCosto" class="text-sm">
    <button type="button" class="font-medium text-campo-800 underline dark:text-campo-300" @click="emit('irAlCosto')">
      {{ ES_COSTO.etiqueta }}
    </button>
    <p class="text-tierra-600 dark:text-tierra-300">{{ ES_COSTO.ayuda }}</p>
  </div>
</template>
