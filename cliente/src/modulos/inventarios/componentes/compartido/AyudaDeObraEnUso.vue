<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** Qué hacer cuando el costo toca mercadería puesta en una obra que ya está en uso (solo con esos dos módulos). */
const sesion = usarSesion();
const aplica = computed(() => sesion.moduloActivo('contabilidad') && sesion.moduloActivo('activos-fijos'));
</script>

<template>
  <details v-if="aplica" class="text-sm text-tierra-700 dark:text-tierra-200">
    <summary class="cursor-pointer font-medium">¿Y si parte fue a una obra que ya está en uso?</summary>
    <ul class="mt-2 list-disc space-y-1 pl-5">
      <li>El costo se guarda, pero su contador debe hacer la partida a mano. Esa partida cubre todo el documento.</li>
      <li>Si la parte de la obra es importante, regístrela también en Activos fijos.</li>
      <li>Si después anula este costo, hay que reversar esa partida manual.</li>
    </ul>
  </details>
</template>
