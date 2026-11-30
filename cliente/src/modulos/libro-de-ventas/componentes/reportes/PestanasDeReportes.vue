<script setup lang="ts">
import { reporteTrasLaTecla } from '../../composables/reportes/datos-del-reporte';
import type { ClaveDeReporte } from '../../servicios/reportes.api';
import { REPORTES_DISPONIBLES } from '../../textos-de-reportes';

/** Los reportes como pestañas; las flechas, Inicio y Fin cambian de una a otra. */
const reporte = defineModel<ClaveDeReporte>({ required: true });

const idDe = (clave: ClaveDeReporte) => `pestana-reporte-${clave}`;

function alPulsar(evento: KeyboardEvent): void {
  const destino = reporteTrasLaTecla(reporte.value, evento.key);
  if (!destino) return;
  evento.preventDefault();
  reporte.value = destino;
  document.getElementById(idDe(destino))?.focus();
}
</script>

<template>
  <div
    role="tablist"
    aria-label="Reportes de ventas"
    class="mb-4 flex gap-1 overflow-x-auto border-b border-tierra-200 print:hidden dark:border-tierra-700"
  >
    <button
      v-for="item in REPORTES_DISPONIBLES"
      :id="idDe(item.clave)"
      :key="item.clave"
      type="button"
      role="tab"
      :aria-selected="reporte === item.clave"
      aria-controls="panel-del-reporte"
      :tabindex="reporte === item.clave ? 0 : -1"
      class="-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-medium"
      :class="
        reporte === item.clave
          ? 'border-campo-700 text-campo-800 dark:border-campo-400 dark:text-campo-300'
          : 'border-transparent text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white'
      "
      @click="reporte = item.clave"
      @keydown="alPulsar"
    >
      {{ item.titulo }}
    </button>
  </div>
</template>
