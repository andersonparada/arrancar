<script setup lang="ts">
/** Tras anular una factura cobrada: dónde quedó el dinero del cliente. */
</script>

<template>
  <p class="text-sm" role="status">
    Quedó dinero a favor del cliente: aplíquelo a otra factura o devuélvalo.
    <RouterLink class="font-medium underline" :to="{ name: 'cuentas-por-cobrar.saldos-a-favor' }">
      Ir a «Saldos a favor»
    </RouterLink>
  </p>
</template>
