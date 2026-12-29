<script setup lang="ts">
import { computed } from 'vue';
import { DESTINOS_DE_LO_HECHO } from '../../composables/devoluciones-de-venta/lo-hecho-al-momento';
import type { DestinoDeLoHecho, LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';

/** «¿Qué pasó con lo que devuelve?»: tres respuestas, ninguna marcada. */
const props = defineProps<{ linea: LineaParaDevolver; error?: string | undefined }>();
const destinos = defineModel<Record<string, DestinoDeLoHecho>>({ required: true });
const idError = computed(() => `destino-${props.linea.lineaId}-error`);
const elegir = (destino: DestinoDeLoHecho) => {
  destinos.value = { ...destinos.value, [props.linea.lineaId]: destino };
};
</script>

<template>
  <fieldset class="space-y-2" :aria-describedby="error ? idError : undefined">
    <legend class="text-sm font-medium">¿Qué pasó con lo que devuelve de {{ linea.descripcion }}?</legend>
    <div class="grid gap-2 sm:grid-cols-3">
      <label
        v-for="destino in DESTINOS_DE_LO_HECHO"
        :key="destino.valor"
        class="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-3 py-2 ring-1 ring-tierra-200 has-checked:bg-campo-50 has-checked:ring-2 has-checked:ring-campo-500 dark:ring-tierra-700 dark:has-checked:bg-tierra-800"
      >
        <input
          :checked="destinos[linea.lineaId] === destino.valor"
          type="radio"
          :name="`destino-${linea.lineaId}`"
          class="mt-0.5 size-4 shrink-0"
          @change="elegir(destino.valor)"
        />
        <span class="min-w-0">
          <span class="block text-sm font-medium">{{ destino.texto }}</span>
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ destino.ayuda }}</span>
        </span>
      </label>
    </div>
    <p v-if="error" :id="idError" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ error }}</p>
  </fieldset>
</template>
