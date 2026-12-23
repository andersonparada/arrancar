<script setup lang="ts">
/** Una labor de la lista con su casilla; toda la fila se puede tocar. */
defineProps<{ valor: string; titulo: string; detalle: string; impedimento?: string }>();
const marcadas = defineModel<string[]>({ required: true });
</script>

<template>
  <label class="flex gap-3 py-2" :class="impedimento ? 'cursor-not-allowed' : 'cursor-pointer'">
    <input
      v-model="marcadas"
      type="checkbox"
      :value="valor"
      :disabled="!!impedimento"
      class="mt-0.5 size-5 shrink-0 rounded border-tierra-300 text-campo-700 focus:ring-campo-500 disabled:opacity-50"
    />
    <span class="min-w-0 text-sm">
      <span class="block font-medium break-words">{{ titulo }}</span>
      <span class="block break-words text-tierra-600 dark:text-tierra-300">{{ detalle }}</span>
      <span v-if="impedimento" class="block text-amber-800 dark:text-amber-300">{{ impedimento }}</span>
    </span>
  </label>
</template>
