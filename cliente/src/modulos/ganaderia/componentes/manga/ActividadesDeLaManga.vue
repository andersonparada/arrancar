<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { actividadesDisponibles } from '../../composables/reproduccion/actividades-de-manga';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';

/**
 * Qué Manga se usa: la de pesaje y reproducción (que elige su actividad al prepararse) o la de sanidad. Solo se ofrecen
 * las que el usuario puede usar.
 */
defineProps<{ actual: 'manga' | 'sanidad' }>();
const sesion = usarSesion();
const especies = usarEspeciesHabilitadas();
const actividades = computed(() =>
  [
    {
      clave: 'manga',
      texto: 'Pesaje y reproducción',
      ruta: 'ganaderia.manga',
      puede: actividadesDisponibles(sesion.puede, especies.value).length > 0,
    },
    {
      clave: 'sanidad',
      texto: 'Aplicar sanidad',
      ruta: 'ganaderia.manga-sanidad',
      puede: sesion.puede('ganaderia.sanidad.crear'),
    },
  ].filter((actividad) => actividad.puede && sesion.puede('ganaderia.jornadas.crear')),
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
