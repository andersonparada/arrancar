<script setup lang="ts">
/** En una planilla con pagos: por qué no está «Anular» y qué hacer, en orden. */
defineProps<{ pasos: string[]; puedeVerPagos: boolean }>();
const emit = defineEmits<{ verPagos: [] }>();
</script>

<template>
  <section class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-700/40" aria-label="Para anular esta planilla">
    <h2 class="font-medium">Tiene pagos: para anularla</h2>
    <ol class="mt-1 list-decimal space-y-1 pl-5">
      <li v-for="paso in pasos" :key="paso">{{ paso }}</li>
    </ol>
    <button
      v-if="puedeVerPagos"
      type="button"
      class="mt-2 font-medium text-campo-700 underline dark:text-campo-300"
      @click="emit('verPagos')"
    >
      Ver los pagos
    </button>
  </section>
</template>
