<script setup lang="ts" generic="T extends string">
/** Una fila de botones grandes donde se elige una sola respuesta. */
defineProps<{ etiqueta: string; opciones: Record<T, string>; elegida: T | null }>();
defineEmits<{ elegir: [valor: T] }>();
</script>

<template>
  <div role="group" :aria-label="etiqueta" class="flex flex-wrap gap-2">
    <button
      v-for="(texto, valor) in opciones"
      :key="valor"
      type="button"
      class="min-h-11 rounded-lg px-3 text-sm font-medium ring-1 focus-visible:outline-2 focus-visible:outline-campo-500"
      :class="
        elegida === valor
          ? 'bg-campo-700 text-white ring-campo-700'
          : 'bg-white text-tierra-800 ring-tierra-300 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-600'
      "
      :aria-pressed="elegida === valor"
      @click="$emit('elegir', valor as T)"
    >
      {{ texto }}
    </button>
  </div>
</template>
