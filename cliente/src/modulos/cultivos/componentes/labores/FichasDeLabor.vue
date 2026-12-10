<script setup lang="ts">
import { computed, useId } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/**
 * La labor en fichas (un toque) y, para las que no están entre las fichas, un selector con buscador. Cada ficha es una opción de un grupo; el
 * lector de pantalla dice cuál está elegida.
 */
const props = defineProps<{
  fichas: { id: string; nombre: string }[];
  todas: OpcionDeRegistro[];
  error?: string;
}>();
const modelo = defineModel<string | null>({ required: true });
const id = useId();
const otra = computed({
  get: () => (props.fichas.some((ficha) => ficha.id === modelo.value) ? null : modelo.value),
  set: (valor) => {
    if (valor) modelo.value = valor;
  },
});
</script>

<template>
  <div class="space-y-3">
    <p :id="id" class="text-sm font-medium text-tierra-700 dark:text-tierra-200">
      Labor<span class="text-red-600" aria-hidden="true"> *</span>
    </p>
    <div role="radiogroup" :aria-labelledby="id" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <button
        v-for="ficha in fichas"
        :key="ficha.id"
        type="button"
        role="radio"
        :aria-checked="modelo === ficha.id"
        class="min-h-12 rounded-xl px-3 py-2 text-sm font-medium ring-1 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
        :class="
          modelo === ficha.id
            ? 'bg-campo-700 text-white ring-campo-700 dark:bg-campo-600'
            : 'bg-white text-tierra-800 ring-tierra-300 hover:bg-tierra-100 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-600 dark:hover:bg-tierra-700'
        "
        @click="modelo = ficha.id"
      >
        {{ ficha.nombre }}
      </button>
    </div>
    <CampoSelector v-model="otra" etiqueta="Otra labor" :opciones="todas" :error="error" />
  </div>
</template>
