<script setup lang="ts">
import { pestanaTrasLaTecla } from '@/modulos/core/utilidades/pestanas';
import type { PestanaDelDinero } from '../../composables/dinero-guardado/usar-dinero-guardado';

/** Salidas y conteos; las flechas pasan de una a otra. */
const props = defineProps<{ pestanas: PestanaDelDinero[] }>();
const actual = defineModel<PestanaDelDinero>({ required: true });
const NOMBRES: Record<PestanaDelDinero, string> = { salidas: 'Salidas', conteos: 'Conteos' };

function alPulsarUnaTecla(evento: KeyboardEvent): void {
  const destino = pestanaTrasLaTecla(props.pestanas, actual.value, evento.key);
  if (!destino) return;
  evento.preventDefault();
  actual.value = destino;
  document.getElementById(`pestana-${destino}`)?.focus();
}
</script>

<template>
  <div role="tablist" aria-label="Dinero guardado" class="flex gap-1 border-b border-tierra-200 dark:border-tierra-700">
    <button
      v-for="pestana in pestanas"
      :id="`pestana-${pestana}`"
      :key="pestana"
      type="button"
      role="tab"
      :aria-selected="actual === pestana"
      aria-controls="panel-del-dinero"
      :tabindex="actual === pestana ? 0 : -1"
      class="-mb-px border-b-2 px-4 py-2.5 text-sm font-medium"
      :class="
        actual === pestana
          ? 'border-campo-700 text-campo-800 dark:border-campo-400 dark:text-campo-300'
          : 'border-transparent text-tierra-600 dark:text-tierra-300'
      "
      @click="actual = pestana"
      @keydown="alPulsarUnaTecla"
    >
      {{ NOMBRES[pestana] }}
    </button>
  </div>
</template>
