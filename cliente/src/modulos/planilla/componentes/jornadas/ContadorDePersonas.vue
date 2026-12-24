<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { useId } from 'vue';
import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { Minus, Plus } from 'lucide-vue-next';

/** Cuántas personas fueron, con botones grandes para el celular o escribiendo el número. */
const props = defineProps<{ personas: number; tope: number; error?: string }>();
const emit = defineEmits<{ cambiar: [personas: number] }>();
const id = useId();
const boton =
  'flex size-12 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-tierra-300 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-tierra-900 dark:ring-tierra-600';
/** Personas completas y hasta el tope: nada se recorta por su cuenta. */
const errorDePersonas = (texto: string): string | null =>
  errorDeCifra(texto, 0) ?? (Number(sinMiles(texto)) > props.tope ? `Son como máximo ${props.tope} personas.` : null);
/** Lo mal escrito no cambia la cuenta: la casilla lo explica y no deja guardar. */
const escribir = (texto: string) => {
  if (!errorDePersonas(texto)) emit('cambiar', Number(texto));
};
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
      <CasillaDeNumero
        :id="id"
        :valor="personas"
        etiqueta="Personas"
        modo-de-entrada="numeric"
        :revisar="errorDePersonas"
        class="h-12 w-20 rounded-xl border-0 bg-white text-center text-xl font-semibold ring-1 ring-tierra-300 focus:ring-2 focus:ring-campo-500 dark:bg-tierra-800 dark:ring-tierra-600"
        :aria-invalid="!!error"
        @cambiar="escribir"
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
