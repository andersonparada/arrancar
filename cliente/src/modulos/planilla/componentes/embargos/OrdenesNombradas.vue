<script setup lang="ts">
/** Las otras órdenes de la persona que la resolución nombra, y si las favorece. */
defineProps<{ otras: { id: string; texto: string }[] }>();
const nombradas = defineModel<Record<string, 'nombra' | 'favorece'>>({ required: true });

function marcar(id: string, como: 'nombra' | 'favorece' | ''): void {
  const resto = Object.fromEntries(Object.entries(nombradas.value).filter(([clave]) => clave !== id));
  nombradas.value = como ? { ...resto, [id]: como } : resto;
}
</script>

<template>
  <fieldset class="space-y-2">
    <legend class="text-sm font-semibold">¿Nombra otras órdenes de la persona?</legend>
    <label v-for="orden in otras" :key="orden.id" class="flex flex-col gap-1 text-sm sm:flex-row sm:items-center">
      <span class="min-w-0 flex-1 wrap-break-word">{{ orden.texto }}</span>
      <select
        :value="nombradas[orden.id] ?? ''"
        class="min-h-11 rounded-lg border-0 bg-white px-3 py-2 text-base ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700"
        @change="marcar(orden.id, ($event.target as HTMLSelectElement).value as 'nombra' | 'favorece' | '')"
      >
        <option value="">No la nombra</option>
        <option value="favorece">La nombra y la favorece</option>
        <option value="nombra">La nombra</option>
      </select>
    </label>
  </fieldset>
</template>
