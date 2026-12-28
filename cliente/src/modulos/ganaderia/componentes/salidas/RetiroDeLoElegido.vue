<script setup lang="ts">
/** Se ve al elegir animales o lotes que siguen en retiro de carne, antes de intentar la venta. */
defineProps<{ avisos: string[] }>();
</script>

<template>
  <div role="status">
    <div
      v-if="avisos.length"
      class="space-y-1 rounded-xl border border-trigo-400 bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10"
    >
      <p class="font-medium">Ojo con el retiro de carne</p>
      <ul>
        <li v-for="aviso in avisos" :key="aviso">{{ aviso }}</li>
      </ul>
      <p>
        La venta no pasa así: quite lo que está en retiro o espere. Solo quien tiene permiso puede forzarla, con su
        motivo.
      </p>
    </div>
  </div>
</template>
