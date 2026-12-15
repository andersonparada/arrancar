<script setup lang="ts">
import type { DatosDePestana } from '../../composables/cifras/catalogo-de-cifras';
import type { TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';

/** Las tablas de cifras como pestañas; las flechas, Inicio y Fin pasan de una a otra. */
const actual = defineModel<TablaDeCifra>({ required: true });
const props = defineProps<{ pestanas: readonly DatosDePestana[] }>();
const idDe = (tabla: string): string => `pestana-de-cifras-${tabla}`;

function destinoDe(tecla: string): TablaDeCifra | null {
  const claves = props.pestanas.map((p) => p.tabla);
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
    aria-label="Tablas de cifras de la ley"
    class="mb-4 flex gap-1 overflow-x-auto border-b border-tierra-200 dark:border-tierra-700"
  >
    <button
      v-for="pestana in pestanas"
      :id="idDe(pestana.tabla)"
      :key="pestana.tabla"
      type="button"
      role="tab"
      :aria-selected="actual === pestana.tabla"
      aria-controls="panel-de-cifras"
      :tabindex="actual === pestana.tabla ? 0 : -1"
      class="-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium"
      :class="
        actual === pestana.tabla
          ? 'border-campo-700 text-campo-800 dark:border-campo-400 dark:text-campo-300'
          : 'border-transparent text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white'
      "
      @click="actual = pestana.tabla"
      @keydown="alPulsarUnaTecla"
    >
      {{ pestana.texto }}
    </button>
  </div>
</template>
