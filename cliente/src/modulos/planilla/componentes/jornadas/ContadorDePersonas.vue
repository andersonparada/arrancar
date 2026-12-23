<script setup lang="ts">
import { useId } from 'vue';
import { Minus, Plus } from 'lucide-vue-next';

/** Cuántas personas fueron, con botones grandes para el celular o escribiendo el número. */
const props = defineProps<{ personas: number; tope: number; error?: string }>();
const emit = defineEmits<{ cambiar: [personas: number] }>();
const id = useId();
const boton =
  'flex size-12 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-tierra-300 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-tierra-900 dark:ring-tierra-600';
const escribir = (evento: Event) => emit('cambiar', Number((evento.target as HTMLInputElement).value));
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-sm font-medium text-tierra-700 dark:text-tierra-200">Personas</label>
    <div class="flex items-center gap-2">
      <button
        type="button"
        :class="boton"
        aria-label="Una persona menos"
        :disabled="props.personas <= 1"
        @click="emit('cambiar', personas - 1)"
      >
        <Minus class="size-5" aria-hidden="true" />
      </button>
      <input
        :id="id"
        :value="personas"
        inputmode="numeric"
        class="h-12 w-20 rounded-xl border-0 bg-white text-center text-xl font-semibold ring-1 ring-tierra-300 focus:ring-2 focus:ring-campo-500 dark:bg-tierra-800 dark:ring-tierra-600"
        :aria-invalid="!!error"
        @change="escribir"
      />
      <button
        type="button"
        :class="boton"
        aria-label="Una persona más"
        :disabled="personas >= tope"
        @click="emit('cambiar', personas + 1)"
      >
        <Plus class="size-5" aria-hidden="true" />
      </button>
    </div>
    <p v-if="error" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </div>
</template>
