<script setup lang="ts" generic="Valor extends string">
import { useId } from 'vue';

/** Pocas opciones a la vista, como botones grandes: una pulsación, sin abrir listas. */
defineProps<{ etiqueta: string; opciones: { valor: Valor; texto: string }[]; error?: string }>();
const elegido = defineModel<Valor>({ required: true });
const nombre = useId();
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-medium">{{ etiqueta }}</legend>
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label
        v-for="opcion in opciones"
        :key="opcion.valor"
        class="flex cursor-pointer items-center gap-2 rounded-lg p-3 text-sm ring-1 has-focus-visible:ring-2 has-focus-visible:ring-campo-500"
        :class="
          elegido === opcion.valor
            ? 'bg-campo-50 ring-campo-700 dark:bg-campo-900/40 dark:ring-campo-400'
            : 'ring-tierra-200 dark:ring-tierra-700'
        "
      >
        <input v-model="elegido" type="radio" :name="nombre" :value="opcion.valor" class="accent-campo-700" />
        {{ opcion.texto }}
      </label>
    </div>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
