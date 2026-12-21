<script setup lang="ts">
import { ref, useId } from 'vue';

/**
 * «Más información» bajo un campo difícil. Despliega el párrafo en la misma página (no es un tooltip: en el
 * celular no hay «pasar el mouse»). `donde` es «Dónde lo encuentro».
 */
defineProps<{ texto: string; donde?: string; etiqueta?: string }>();

const abierta = ref(false);
const id = useId();
</script>

<template>
  <div class="text-sm">
    <button
      type="button"
      class="rounded font-medium text-campo-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-campo-300"
      :aria-expanded="abierta"
      :aria-controls="id"
      @click="abierta = !abierta"
    >
      {{ abierta ? 'Menos información' : (etiqueta ?? 'Más información') }}
    </button>
    <div
      v-show="abierta"
      :id="id"
      class="mt-1.5 rounded-lg bg-tierra-100 p-3 text-tierra-800 dark:bg-tierra-800 dark:text-tierra-100"
    >
      <p>{{ texto }}</p>
      <p v-if="donde" class="mt-2"><span class="font-medium">Dónde lo encuentro:</span> {{ donde }}</p>
    </div>
  </div>
</template>
