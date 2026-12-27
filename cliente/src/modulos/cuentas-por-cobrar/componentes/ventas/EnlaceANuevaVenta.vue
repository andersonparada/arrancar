<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <RouterLink
    v-permiso="'cuentas-por-cobrar.ventas.crear'"
    class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-700"
    :to="{ name: 'cuentas-por-cobrar.mostrador' }"
  >
    Nueva venta
  </RouterLink>
</template>
