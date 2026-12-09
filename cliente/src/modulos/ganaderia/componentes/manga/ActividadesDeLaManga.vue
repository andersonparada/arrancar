<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** Qué se hace en la manga: pesar o aplicar sanidad. Solo se ofrecen las actividades que el usuario puede hacer. */
defineProps<{ actual: 'pesaje' | 'sanidad' }>();
const sesion = usarSesion();
const actividades = computed(() =>
  [
    { clave: 'pesaje', texto: 'Pesar', ruta: 'ganaderia.manga', permiso: 'ganaderia.pesajes.crear' },
    { clave: 'sanidad', texto: 'Aplicar sanidad', ruta: 'ganaderia.manga-sanidad', permiso: 'ganaderia.sanidad.crear' },
  ].filter((actividad) => sesion.puede(actividad.permiso)),
);
</script>

<template>
  <nav v-if="actividades.length > 1" aria-label="Qué se hace en la manga" class="flex gap-2">
    <RouterLink
      v-for="actividad in actividades"
      :key="actividad.clave"
      :to="{ name: actividad.ruta }"
      class="inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
      :class="
        actual === actividad.clave
          ? 'border-campo-700 bg-campo-700 text-white dark:border-campo-500 dark:bg-campo-600'
          : 'border-tierra-300 hover:bg-tierra-100 dark:border-tierra-600 dark:hover:bg-tierra-800'
      "
      :aria-current="actual === actividad.clave ? 'page' : undefined"
    >
      {{ actividad.texto }}
    </RouterLink>
  </nav>
</template>
