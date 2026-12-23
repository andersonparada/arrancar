<script setup lang="ts">
import { TEXTOS_DE_APROBACIONES } from '../../textos-de-aprobaciones';

/** Lo que hay que saber de las aprobaciones: lo principal a la vista y el resto plegado. */
</script>

<template>
  <p class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
    {{ TEXTOS_DE_APROBACIONES.ayuda }} {{ TEXTOS_DE_APROBACIONES.noSustituyeFirmas }}
  </p>
  <details class="mb-3 text-sm text-tierra-600 dark:text-tierra-300">
    <summary
      class="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
    >
      Cómo funcionan las aprobaciones
    </summary>
    <ul class="mt-2 list-disc space-y-1 pl-5">
      <li>{{ TEXTOS_DE_APROBACIONES.dosAprobadores }}</li>
      <li>{{ TEXTOS_DE_APROBACIONES.sinAnticipos }}</li>
      <li>{{ TEXTOS_DE_APROBACIONES.sinReferencia }}</li>
    </ul>
  </details>
</template>
