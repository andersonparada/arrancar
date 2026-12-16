<script setup lang="ts">
import type { Component } from 'vue';
import { FRASE_DE_QUIEN } from '../ayuda/ayuda-de-pantalla';
import BotonBase from './BotonBase.vue';

/**
 * Lista vacía. Acción estándar: `accion` es el texto del botón («Crear el primero») y solo se pasa si el usuario
 * tiene el permiso; si no, `pedirA` dice a quién pedirlo. El botón avisa con `accion`; el slot sirve para casos
 * distintos (varios botones, un enlace).
 */
defineProps<{
  icono: Component;
  titulo: string;
  descripcion?: string;
  accion?: string;
  pedirA?: 'cuenta' | 'soporte';
}>();
defineEmits<{ accion: [] }>();
</script>

<template>
  <div
    class="flex flex-col items-center rounded-2xl border border-dashed border-tierra-300 px-6 py-12 text-center dark:border-tierra-700"
  >
    <component :is="icono" class="size-10 text-tierra-400" aria-hidden="true" />
    <h2 class="mt-3 font-semibold">{{ titulo }}</h2>
    <p v-if="descripcion" class="mt-1 max-w-sm text-sm text-tierra-600 dark:text-tierra-300">{{ descripcion }}</p>
    <div v-if="accion || $slots.default" class="mt-5">
      <BotonBase v-if="accion" @click="$emit('accion')">{{ accion }}</BotonBase>
      <slot />
    </div>
    <p v-else-if="pedirA" class="mt-4 max-w-sm text-sm text-tierra-700 dark:text-tierra-300">
      {{ FRASE_DE_QUIEN[pedirA] }}
    </p>
  </div>
</template>
