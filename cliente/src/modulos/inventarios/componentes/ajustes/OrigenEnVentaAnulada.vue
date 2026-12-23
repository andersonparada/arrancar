<script setup lang="ts">
import OfertaDeDocumentoCorrecto from '../compartido/OfertaDeDocumentoCorrecto.vue';

/** El ajuste que creó la anulación de una venta: qué hacer si la causa está equivocada y, ya anulado, qué registrar. */
defineProps<{ anulado: boolean }>();
</script>

<template>
  <OfertaDeDocumentoCorrecto v-if="anulado" />
  <p v-else class="text-sm text-tierra-600 dark:text-tierra-300 print:hidden">
    Lo creó la anulación de una venta. Si la causa está equivocada, anúlelo y registre el documento que corresponde.
  </p>
</template>
