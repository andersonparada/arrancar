<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** Por qué no se ofrece fiar cuando todo lo demás lo permite, y cómo corregirlo. */
defineProps<{ nombre: string }>();
const sesion = usarSesion();
const puedeCambiarla = computed(
  () => sesion.puede('cuentas-por-cobrar.formas.ver') && sesion.puede('cuentas-por-cobrar.formas.editar'),
);
</script>

<template>
  <p class="text-sm text-tierra-600 dark:text-tierra-300">
    La forma de venta «{{ nombre }}» no admite crédito.
    <RouterLink
      v-if="puedeCambiarla"
      :to="{ name: 'cuentas-por-cobrar.formas' }"
      class="font-medium underline underline-offset-2"
      >Cambiarla</RouterLink
    >
    <template v-else>Pídalo a quien administra las formas de venta.</template>
  </p>
</template>
