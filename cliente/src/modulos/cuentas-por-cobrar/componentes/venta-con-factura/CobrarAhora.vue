<script setup lang="ts">
import { HandCoins } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarPuedeCobrar } from '../../composables/cobros/usar-puede-cobrar';
import type { RutaDeCobrarAhora } from '../../composables/venta-con-factura/cobrar-ahora';

/** La factura quedó debiendo: si le pagaron por depósito, se cobra de una vez. Solo para quien puede cobrar. */
defineProps<{ ruta: RutaDeCobrarAhora }>();
const puedeCobrar = usarPuedeCobrar();
</script>

<template>
  <RouterLink
    v-if="puedeCobrar"
    :to="ruta"
    class="inline-flex min-h-10 items-center gap-2 rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:ring-offset-2 focus-visible:outline-none"
  >
    <HandCoins class="size-4" aria-hidden="true" />
    Cobrar ahora
  </RouterLink>
</template>
