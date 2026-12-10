<script setup lang="ts">
import { ShieldAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';

/** Antes de ordeñar: cuántos animales de la finca siguen en retiro de leche, con el camino a ver cuáles son. */
defineProps<{ cantidad: number }>();
</script>

<template>
  <div
    v-if="cantidad > 0"
    class="flex gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
    role="alert"
  >
    <ShieldAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
    <p>
      <strong>{{ cantidad }} {{ cantidad === 1 ? 'animal' : 'animales' }} en retiro de leche.</strong>
      La leche de las hembras tratadas va a descarte y no se vende: anótela en «Descartada».
      <RouterLink :to="{ name: 'ganaderia.en-retiro' }" class="font-medium underline">Ver cuáles son</RouterLink>
    </p>
  </div>
</template>
