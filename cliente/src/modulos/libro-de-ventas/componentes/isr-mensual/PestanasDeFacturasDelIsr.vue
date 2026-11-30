<script setup lang="ts">
import type { VistaDeFilas } from '../../composables/isr-mensual/datos-del-isr';
import { PESTANAS_DE_FACTURAS } from '../../textos-del-isr';

/** Todas las facturas, las sujetas a retención o las de pago directo. Las flechas pasan de una a otra. */
defineProps<{ conteo: Record<VistaDeFilas, number> }>();
const vista = defineModel<VistaDeFilas>({ required: true });
const claves = Object.keys(PESTANAS_DE_FACTURAS) as VistaDeFilas[];

function alPulsarFlecha(evento: KeyboardEvent): void {
  const paso = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
  if (!paso) return;
  const siguiente = claves[(claves.indexOf(vista.value) + paso + claves.length) % claves.length]!;
  vista.value = siguiente;
  document.getElementById(`pestana-isr-${siguiente}`)?.focus();
}
</script>

<template>
  <div
    role="tablist"
    aria-label="Facturas del mes"
    class="mb-3 flex gap-1 overflow-x-auto border-b border-tierra-200 dark:border-tierra-700"
  >
    <button
      v-for="clave in claves"
      :id="`pestana-isr-${clave}`"
      :key="clave"
      type="button"
      role="tab"
      :aria-selected="vista === clave"
      :tabindex="vista === clave ? 0 : -1"
      class="-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-medium"
      :class="
        vista === clave
          ? 'border-campo-700 text-campo-800 dark:border-campo-400 dark:text-campo-300'
          : 'border-transparent text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white'
      "
      @click="vista = clave"
      @keydown="alPulsarFlecha"
    >
      {{ PESTANAS_DE_FACTURAS[clave] }} ({{ conteo[clave] }})
    </button>
  </div>
</template>
