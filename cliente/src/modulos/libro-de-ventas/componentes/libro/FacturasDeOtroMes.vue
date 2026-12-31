<script setup lang="ts">
/** Las facturas cuyo IVA es de otro mes: informativas, fuera de los totales. */
defineProps<{ lineas?: string[] | undefined }>();
</script>

<template>
  <section v-if="lineas?.length" class="mt-4 mb-4 text-sm" role="note">
    <h2 class="mb-1 font-semibold">Facturas de otro mes (fuera de los totales)</h2>
    <ul class="list-disc space-y-1 pl-5 break-words">
      <li v-for="linea in lineas" :key="linea">{{ linea }}</li>
    </ul>
  </section>
</template>
