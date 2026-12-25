<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** La carga inicial sigue abierta: quien puede cerrarla va a donde se cierra; a los demás se les dice quién. */
const sesion = usarSesion();
const puedeCerrar = sesion.puede('empresas.carga-inicial.cerrar');
</script>

<template>
  <p class="mt-6 text-sm text-tierra-600 dark:text-tierra-300" role="status">
    La carga inicial sigue abierta: las aperturas se armarán solas cuando se cierre.
    <RouterLink
      v-if="puedeCerrar && sesion.empresa"
      :to="{ name: 'empresas.ficha', params: { empresaId: sesion.empresa.id } }"
      class="font-medium text-campo-700 underline dark:text-campo-300"
    >
      Ir a cerrar la carga inicial
    </RouterLink>
    <template v-else>La cierra el dueño en los datos de la empresa.</template>
  </p>
</template>
