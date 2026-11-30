<script setup lang="ts">
/** Los espacios para firmar, que solo salen en papel (el Libro de inventarios: comerciante y contador). */
defineProps<{ firmas: string[] }>();
</script>

<template>
  <ul v-if="firmas.length" class="mt-16 hidden grid-cols-2 gap-10 print:grid">
    <li v-for="firma in firmas" :key="firma" class="border-t border-tierra-700 pt-1 text-center text-sm">
      {{ firma }}
    </li>
  </ul>
</template>
