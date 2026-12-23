<script setup lang="ts">
import { useId } from 'vue';

/** Una pregunta que se contesta, sin respuesta marcada de antemano: no se supone nada. */
defineProps<{ pregunta: string; ayuda?: string; error?: string }>();
const respuesta = defineModel<boolean | null>({ required: true });
const nombre = useId();
const opciones = [
  { valor: true, texto: 'Sí' },
  { valor: false, texto: 'No' },
];
</script>

<template>
  <fieldset class="space-y-1.5" :aria-invalid="!!error">
    <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">
      {{ pregunta }}<span class="text-red-600" aria-hidden="true"> *</span>
    </legend>
    <div class="flex gap-2">
      <label
        v-for="opcion in opciones"
        :key="opcion.texto"
        class="flex min-h-11 min-w-20 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm ring-1 has-focus-visible:ring-2 has-focus-visible:ring-campo-500"
        :class="
          respuesta === opcion.valor
            ? 'bg-campo-700 text-white ring-campo-700'
            : 'bg-white ring-tierra-300 dark:bg-tierra-900 dark:ring-tierra-600'
        "
      >
        <input v-model="respuesta" type="radio" class="sr-only" :name="nombre" :value="opcion.valor" />
        {{ opcion.texto }}
      </label>
    </div>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
    <p v-else-if="ayuda" class="text-xs text-tierra-500">{{ ayuda }}</p>
  </fieldset>
</template>
