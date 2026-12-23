<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { notasDeAyuda } from '../../composables/mejoras/ayuda-de-notas-de-credito';

/** Ayuda plegada de la pestaña Mejoras: qué pasa con las notas de crédito aplicadas al activo. */
const sesion = usarSesion();
const notas = computed(() => notasDeAyuda(sesion.moduloActivo('contabilidad')));
</script>

<template>
  <details class="rounded-2xl text-sm ring-1 ring-tierra-200/70 dark:ring-tierra-700">
    <summary
      class="cursor-pointer rounded-2xl px-4 py-3 font-medium text-campo-800 focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-campo-300"
    >
      Ayuda sobre mejoras y notas de crédito
    </summary>
    <div class="space-y-4 px-4 pb-4 text-tierra-700 dark:text-tierra-300">
      <section v-for="nota in notas" :key="nota.titulo">
        <h3 class="font-medium text-tierra-800 dark:text-tierra-100">{{ nota.titulo }}</h3>
        <ul v-if="nota.puntos.length > 1" class="mt-1 list-disc space-y-1 pl-5">
          <li v-for="punto in nota.puntos" :key="punto">{{ punto }}</li>
        </ul>
        <p v-else class="mt-1">{{ nota.puntos[0] }}</p>
      </section>
    </div>
  </details>
</template>
