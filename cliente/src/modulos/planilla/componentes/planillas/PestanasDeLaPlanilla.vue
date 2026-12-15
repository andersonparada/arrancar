<script setup lang="ts">
import { useId } from 'vue';
import type { PestanaDeLaPlanilla } from '../../composables/planillas/pestanas-de-planilla';

/** Pestañas de la ficha; las flechas, Inicio y Fin pasan de una a otra. El panel lo pone la página con `role="tabpanel"`. */
const actual = defineModel<string>({ required: true });
const props = defineProps<{ pestanas: PestanaDeLaPlanilla[] }>();
const base = useId();
const idDe = (clave: string): string => `${base}-${clave}`;

function destinoDe(tecla: string): string | null {
  const claves = props.pestanas.map((p) => p.clave);
  const posicion = claves.indexOf(actual.value);
  const saltos: Record<string, number> = {
    ArrowRight: (posicion + 1) % claves.length,
    ArrowLeft: (posicion - 1 + claves.length) % claves.length,
    Home: 0,
    End: claves.length - 1,
  };
  return tecla in saltos ? (claves[saltos[tecla]!] ?? null) : null;
}

function alPulsarUnaTecla(evento: KeyboardEvent): void {
  const destino = destinoDe(evento.key);
  if (!destino) return;
  evento.preventDefault();
  actual.value = destino;
  document.getElementById(idDe(destino))?.focus();
}
</script>

<template>
  <div
    role="tablist"
    aria-label="Secciones de la planilla"
    class="flex gap-1 overflow-x-auto border-b border-tierra-200 dark:border-tierra-700"
  >
    <button
      v-for="pestana in pestanas"
      :id="idDe(pestana.clave)"
      :key="pestana.clave"
      type="button"
      role="tab"
      :aria-selected="actual === pestana.clave"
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
      {{ pestana.texto
      }}<span v-if="pestana.cuenta" class="ml-1.5 rounded-full bg-tierra-100 px-1.5 text-xs dark:bg-tierra-700">{{
        pestana.cuenta
      }}</span>
    </button>
  </div>
</template>
