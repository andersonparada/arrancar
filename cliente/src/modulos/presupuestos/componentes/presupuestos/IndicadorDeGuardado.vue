<script setup lang="ts">
/** A la vista mientras queden guardados: recargar antes de que termine perdería lo escrito. */
defineProps<{ activo: boolean }>();
</script>

<template>
  <div role="status" class="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center print:hidden">
    <p
      v-if="activo"
      class="rounded-full bg-tierra-900 px-4 py-2 text-sm text-white shadow-lg dark:bg-tierra-100 dark:text-tierra-900"
    >
      Guardando…
    </p>
  </div>
</template>
