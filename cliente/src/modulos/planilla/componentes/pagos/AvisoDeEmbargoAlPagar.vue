<script setup lang="ts">
import { AVISO_DE_ORDEN_JUDICIAL } from '../../composables/pagos/bloqueo-por-embargo';

/** En un finiquito: recuerda las órdenes judiciales o, si el servidor detuvo el pago, deja dicho por qué. */
defineProps<{ esFiniquito: boolean; bloqueo: string | null }>();
</script>

<template>
  <p
    v-if="bloqueo"
    class="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900 ring-1 ring-red-300 dark:bg-red-950/30 dark:text-red-100 dark:ring-red-700"
    role="alert"
  >
    {{ bloqueo }}
  </p>
  <p
    v-else-if="esFiniquito"
    class="rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-700"
    role="note"
  >
    {{ AVISO_DE_ORDEN_JUDICIAL }}
  </p>
</template>
