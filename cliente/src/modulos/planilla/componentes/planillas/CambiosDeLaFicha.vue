<script setup lang="ts">
import { computed } from 'vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import { esCambioDeDinero, ordenarCambios, textoDelCambio } from '../../composables/planillas/cambios-de-la-ficha';
import type { FichaDeAprobacion } from '../../servicios/planillas.api';

/** Qué cambió desde la última planilla aprobada del grupo y quién lo hizo: lo que quien aprueba debe conocer. */
const props = defineProps<{ ficha: FichaDeAprobacion }>();
const cambios = computed(() => ordenarCambios(props.ficha.cambios));
</script>

<template>
  <section aria-label="Cambios desde la última planilla aprobada">
    <h3 class="text-sm font-semibold">Cambios desde la última planilla aprobada</h3>
    <p v-if="ficha.desde" class="text-xs text-tierra-500">Aprobada el {{ formatearFechaHora(ficha.desde) }}.</p>
    <p v-else class="text-xs text-tierra-500">Es la primera planilla de este grupo: no hay con qué comparar.</p>
    <p v-if="!cambios.length" class="mt-2 text-sm text-tierra-600 dark:text-tierra-300">
      No hay cambios de personas, cuentas, salarios ni repartos de cuadrilla.
    </p>
    <ul v-else class="mt-2 max-h-56 space-y-2 overflow-y-auto text-sm">
      <li
        v-for="(cambio, indice) in cambios"
        :key="indice"
        class="rounded-lg p-2 ring-1 ring-tierra-200 dark:ring-tierra-700"
        :class="esCambioDeDinero(cambio) ? 'bg-trigo-300/30 dark:bg-trigo-500/10' : ''"
      >
        <span class="font-medium">{{ textoDelCambio(cambio).sujeto }}</span>
        <span class="text-tierra-600 dark:text-tierra-300"> · {{ textoDelCambio(cambio).accion }}</span>
        <span class="block text-xs text-tierra-500"
          >{{ cambio.nombreDelUsuario }} · {{ formatearFechaHora(cambio.en) }}</span
        >
      </li>
    </ul>
  </section>
</template>
