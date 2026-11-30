<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { PESTANAS_DE_RETENCIONES as textos } from '../../textos-de-retenciones';

/** Retenciones y Constancias como pestañas: se pasa de una a la otra sin volver al menú. */
const secciones = [
  { nombre: 'libro-de-ventas.retenciones', texto: textos.retenciones },
  { nombre: 'libro-de-ventas.constancias', texto: textos.constancias },
];
</script>

<template>
  <nav
    aria-label="Secciones de retenciones recibidas"
    class="mb-4 flex gap-1 overflow-x-auto border-b border-tierra-200 print:hidden dark:border-tierra-700"
  >
    <RouterLink
      v-for="seccion in secciones"
      :key="seccion.nombre"
      :to="{ name: seccion.nombre }"
      class="-mb-px flex shrink-0 items-center border-b-2 border-transparent px-4 py-2 text-sm font-medium text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white"
      exact-active-class="!border-campo-700 !text-campo-800 dark:!border-campo-400 dark:!text-campo-300"
    >
      {{ seccion.texto }}
    </RouterLink>
  </nav>
</template>
