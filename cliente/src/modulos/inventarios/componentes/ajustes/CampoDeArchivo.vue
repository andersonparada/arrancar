<script setup lang="ts">
import { useId } from 'vue';
import { TIPOS_DE_SOPORTE } from '../../composables/ajustes/textos-de-ajuste';

/** El archivo de un acta o denuncia (PDF o foto) dentro de un formulario. */
defineProps<{ etiqueta: string; error?: string; ayuda?: string; requerido?: boolean }>();
const archivo = defineModel<File | null>({ required: true });
const id = useId();

function alElegir(evento: Event): void {
  archivo.value = (evento.target as HTMLInputElement).files?.[0] ?? null;
}
</script>

<template>
  <div>
    <label :for="id" class="mb-1 block text-sm font-medium">{{ etiqueta }}</label>
    <input
      :id="id"
      type="file"
      :accept="TIPOS_DE_SOPORTE"
      :required="requerido"
      :aria-invalid="!!error"
      :aria-describedby="error || ayuda ? `${id}-nota` : undefined"
      class="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-tierra-100 file:px-3 file:font-medium dark:file:bg-tierra-700 dark:file:text-tierra-100"
      @change="alElegir"
    />
    <p v-if="error" :id="`${id}-nota`" role="alert" class="mt-1 text-sm text-red-700 dark:text-red-300">{{ error }}</p>
    <p v-else-if="ayuda" :id="`${id}-nota`" class="mt-1 text-xs text-tierra-500">{{ ayuda }}</p>
  </div>
</template>
