<script setup lang="ts">
/** Lo que el servidor avisa sin impedir nada y conviene resolver antes de aprobar. */
defineProps<{ advertencias: { codigo: string; detalle: string }[] | undefined }>();
</script>

<template>
  <ul
    v-if="advertencias?.length"
    role="alert"
    class="space-y-1 rounded-xl bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
  >
    <li v-for="advertencia in advertencias" :key="advertencia.codigo">{{ advertencia.detalle }}</li>
  </ul>
</template>
