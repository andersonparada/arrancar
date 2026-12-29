<script setup lang="ts">
/** Las notas que el servidor pone junto a un estado; también salen al imprimir la pantalla. */
defineProps<{ notas: string[] }>();
</script>

<template>
  <section v-if="notas.length" class="mt-3 space-y-1 text-sm text-tierra-700 dark:text-tierra-300" aria-label="Notas">
    <p v-for="nota in notas" :key="nota" class="print:text-black">{{ nota }}</p>
  </section>
</template>
