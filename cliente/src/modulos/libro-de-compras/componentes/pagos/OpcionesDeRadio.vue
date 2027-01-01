<script setup lang="ts" generic="T extends string">
import { useId } from 'vue';
import type { OpcionDeRadio } from '../../composables/pagos/opciones-del-pago';

/** Una pregunta con sus respuestas a la vista, grandes para el dedo; se recorre con las flechas. */
defineProps<{
  etiqueta: string;
  opciones: OpcionDeRadio<T>[];
  error?: string;
  columnas?: boolean;
  /** La tarjeta ya titula la pregunta: la leyenda queda solo para el lector de pantalla. */
  sinLeyendaVisible?: boolean;
}>();
const modelo = defineModel<T | null>({ required: true });
const id = useId();
</script>

<template>
  <fieldset class="min-w-0" :aria-invalid="!!error" :aria-describedby="error ? `${id}-error` : undefined">
    <legend
      class="mb-1.5 text-sm font-medium text-tierra-700 dark:text-tierra-200"
      :class="{ 'sr-only': sinLeyendaVisible }"
    >
      {{ etiqueta }}
    </legend>
    <div class="grid grid-cols-1 gap-2" :class="columnas ? 'sm:grid-cols-2' : ''">
      <label
        v-for="opcion in opciones"
        :key="opcion.valor"
        class="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg p-3 text-sm ring-1 ring-tierra-200 focus-within:ring-2 focus-within:ring-campo-500 has-checked:bg-campo-50 has-checked:ring-2 has-checked:ring-campo-600 has-disabled:cursor-not-allowed has-disabled:opacity-70 dark:ring-tierra-700 dark:has-checked:bg-campo-900/40"
      >
        <input
          v-model="modelo"
          type="radio"
          :name="id"
          :value="opcion.valor"
          :disabled="opcion.deshabilitada"
          class="mt-0.5 size-5 shrink-0 accent-campo-600"
        />
        <span class="min-w-0">
          <span class="block font-medium break-words">{{ opcion.texto }}</span>
          <span v-if="opcion.ayuda" class="block text-tierra-600 dark:text-tierra-300">{{ opcion.ayuda }}</span>
        </span>
      </label>
    </div>
    <p v-if="error" :id="`${id}-error`" class="mt-1.5 text-sm text-red-700 dark:text-red-400" role="alert">
      {{ error }}
    </p>
  </fieldset>
</template>
