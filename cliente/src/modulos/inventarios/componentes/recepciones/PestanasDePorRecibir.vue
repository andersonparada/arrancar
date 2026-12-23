<script setup lang="ts">
import { pestanaTrasLaTecla } from '@/modulos/core/utilidades/pestanas';
import type { PestanaDePorRecibir } from '../../composables/recepciones/usar-bandeja-por-recibir';

/** Las dos pestañas de «Por recibir»; las flechas pasan de una a otra. */
const actual = defineModel<PestanaDePorRecibir>({ required: true });
const PESTANAS: { clave: PestanaDePorRecibir; texto: string }[] = [
  { clave: 'por-recibir', texto: 'Por recibir' },
  { clave: 'descartadas', texto: 'Descartadas' },
];
const claves = PESTANAS.map(({ clave }) => clave);
const idDe = (clave: string): string => `pestana-${clave}`;

function alPulsarUnaTecla(evento: KeyboardEvent): void {
  const destino = pestanaTrasLaTecla(claves, actual.value, evento.key);
  if (!destino) return;
  evento.preventDefault();
  actual.value = destino;
  document.getElementById(idDe(destino))?.focus();
}
</script>

<template>
  <div
    role="tablist"
    aria-label="Secciones de Por recibir"
    class="mb-4 flex gap-1 overflow-x-auto border-b border-tierra-200 dark:border-tierra-700"
  >
    <button
      v-for="pestana in PESTANAS"
      :id="idDe(pestana.clave)"
      :key="pestana.clave"
      type="button"
      role="tab"
      :aria-selected="actual === pestana.clave"
      aria-controls="panel-de-por-recibir"
      :tabindex="actual === pestana.clave ? 0 : -1"
      class="-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium"
      :class="
        actual === pestana.clave
          ? 'border-campo-700 text-campo-800 dark:border-campo-400 dark:text-campo-300'
          : 'border-transparent text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white'
      "
      @click="actual = pestana.clave"
      @keydown="alPulsarUnaTecla"
    >
      {{ pestana.texto }}
    </button>
  </div>
</template>
