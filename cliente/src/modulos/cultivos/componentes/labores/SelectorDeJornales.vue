<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { Minus, Plus } from 'lucide-vue-next';
import { useId } from 'vue';
import { errorDeJornales, sumarMedio } from '../../composables/labores/edicion-de-labor';

/** Jornales con botones grandes de medio en medio (−/+); también se puede escribir el número. */
defineProps<{ etiqueta: string; ayuda?: string; error?: string }>();
const modelo = defineModel<string>({ required: true });
const id = useId();
const clasesDelBoton =
  'flex size-12 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-tierra-300 hover:bg-tierra-100 active:bg-tierra-200 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-tierra-800 dark:ring-tierra-600 dark:hover:bg-tierra-700';
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <label :for="id" class="text-sm font-medium text-tierra-700 dark:text-tierra-200">{{ etiqueta }}</label>
    <div class="flex items-center gap-2">
      <button
        type="button"
        :class="clasesDelBoton"
        :aria-label="`Quitar medio jornal de ${etiqueta}`"
        @click="modelo = sumarMedio(modelo, -1)"
      >
        <Minus class="size-5" aria-hidden="true" />
      </button>
      <CasillaDeNumero
        :id="id"
        :valor="modelo"
        :etiqueta="etiqueta"
        :revisar="errorDeJornales"
        :aria-invalid="!!error"
        :aria-describedby="error || ayuda ? `${id}-nota` : undefined"
        class="h-12 min-w-0 flex-1 rounded-xl border-0 bg-white text-center text-xl font-semibold tabular-nums ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 aria-invalid:ring-red-500 dark:bg-tierra-800 dark:ring-tierra-700"
        @escribir="modelo = $event"
      />
      <button
        type="button"
        :class="clasesDelBoton"
        :aria-label="`Agregar medio jornal a ${etiqueta}`"
        @click="modelo = sumarMedio(modelo, 1)"
      >
        <Plus class="size-5" aria-hidden="true" />
      </button>
    </div>
    <p v-if="error" :id="`${id}-nota`" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
    <p v-else-if="ayuda" :id="`${id}-nota`" class="text-xs text-tierra-500">{{ ayuda }}</p>
  </div>
</template>
