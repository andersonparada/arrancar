<script setup lang="ts">
import { computed } from 'vue';
import { alternarOpcion, opcionesPorNombre } from '../../composables/configuracion/control-de-variable';
import type { OpcionDeVariable } from '../../servicios/configuracion.api';

/** Marcar varias opciones de una variable. Sin cambios muestra lo heredado y no hay nada que guardar. */
const props = defineProps<{
  etiqueta: string;
  opciones: OpcionDeVariable[];
  heredado: unknown;
  nota?: string;
}>();
const valor = defineModel<unknown>({ required: true });

const marcadas = computed(() => (valor.value ?? props.heredado ?? []) as OpcionDeVariable['valor'][]);
const alCambiar = (opcion: OpcionDeVariable, evento: Event) => {
  const marcada = (evento.target as HTMLInputElement).checked;
  valor.value = alternarOpcion(props.opciones, marcadas.value, { valor: opcion.valor, marcada });
};
</script>

<template>
  <fieldset class="min-w-0 space-y-2">
    <legend class="text-sm font-medium text-tierra-700 dark:text-tierra-200">{{ etiqueta }}</legend>
    <label v-for="opcion in opcionesPorNombre(opciones)" :key="opcion.valor" class="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        class="mt-0.5 size-4 shrink-0 rounded accent-campo-700"
        :checked="marcadas.includes(opcion.valor)"
        @change="alCambiar(opcion, $event)"
      />
      <span class="min-w-0 break-words">{{ opcion.etiqueta }}</span>
    </label>
    <p v-if="nota" class="text-xs text-tierra-500">{{ nota }}</p>
  </fieldset>
</template>
