<script setup lang="ts">
/** Animales con arete o cabezas de un lote: solo se ofrece cuando hay lotes por cabezas. */
defineProps<{ etiqueta: string; animales: string }>();
const porCabezas = defineModel<boolean>({ required: true });
const opciones = [false, true];
</script>

<template>
  <div role="radiogroup" :aria-label="etiqueta" class="grid grid-cols-2 gap-2">
    <button
      v-for="valor in opciones"
      :key="String(valor)"
      type="button"
      role="radio"
      :aria-checked="porCabezas === valor"
      class="min-h-11 rounded-xl border px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-campo-500"
      :class="
        porCabezas === valor
          ? 'border-campo-600 bg-campo-50 dark:bg-tierra-800'
          : 'border-tierra-200 dark:border-tierra-700'
      "
      @click="porCabezas = valor"
    >
      {{ valor ? 'Cabezas de lotes' : animales }}
    </button>
  </div>
</template>
