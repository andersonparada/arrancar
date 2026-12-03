<script setup lang="ts">
import FichaCondicionesDeCredito from './FichaCondicionesDeCredito.vue';

/**
 * La sección de crédito en el formulario del cliente. Las condiciones se guardan con su propio botón (no con el
 * formulario), porque son de la empresa activa y no de toda la cuenta; un cliente nuevo las fija al guardarse.
 */
defineProps<{ registroId: string | null; errores: Record<string, string> }>();
</script>

<template>
  <FichaCondicionesDeCredito v-if="registroId" :registro-id="registroId" />
  <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">
    Guarde el cliente primero: después podrá fijar aquí sus días y su límite de crédito.
  </p>
</template>
