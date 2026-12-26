<script setup lang="ts">
import TarjetaDeAutorizacion from '../embargos/TarjetaDeAutorizacion.vue';
import type { Autorizacion } from '../../servicios/embargos.tipos';

/** Lo que se ha pedido sobre la orden y necesitó a una segunda persona. */
defineProps<{ autorizaciones: Autorizacion[] }>();
const emit = defineEmits<{ ver: [id: string] }>();
</script>

<template>
  <p v-if="!autorizaciones.length" class="text-sm text-tierra-600 dark:text-tierra-300">
    Sobre esta orden no se ha pedido nada que necesite a una segunda persona.
  </p>
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="solicitud in autorizaciones" :key="solicitud.id">
      <TarjetaDeAutorizacion :solicitud="solicitud" @ver="emit('ver', solicitud.id)" />
    </li>
  </ul>
</template>
