<script setup lang="ts">
import { ref } from 'vue';
import { ArrowLeft, CircleHelp } from 'lucide-vue-next';
import { RouterLink, type RouteLocationRaw } from 'vue-router';
import type { AyudaDePantalla } from '../tipos';
import VentanaDeAyuda from './VentanaDeAyuda.vue';

/**
 * `volver` pone arriba del título el enlace a la pantalla de la que se vino (la lista, la ficha…). `ayuda` suma el
 * botón «¿Cómo se usa?» junto al título, que abre la ayuda de la pantalla.
 */
defineProps<{
  titulo: string;
  descripcion?: string;
  volver?: { texto: string; ruta: RouteLocationRaw };
  ayuda?: AyudaDePantalla;
}>();
const ayudaAbierta = ref(false);
</script>

<template>
  <header class="mb-6">
    <RouterLink
      v-if="volver"
      :to="volver.ruta"
      class="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-tierra-600 hover:text-tierra-900 dark:text-tierra-300 dark:hover:text-white"
    >
      <ArrowLeft class="size-4" aria-hidden="true" />
      {{ volver.texto }}
    </RouterLink>
    <div class="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div class="min-w-0 sm:flex-[1_1_18rem]">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 class="text-2xl font-semibold tracking-tight text-tierra-900 dark:text-white">{{ titulo }}</h1>
          <button
            v-if="ayuda"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-campo-800 hover:bg-campo-50 focus-visible:outline-2 focus-visible:outline-campo-500 dark:text-campo-300 dark:hover:bg-tierra-800"
            aria-haspopup="dialog"
            @click="ayudaAbierta = true"
          >
            <CircleHelp class="size-4" aria-hidden="true" />
            ¿Cómo se usa?
          </button>
        </div>
        <p v-if="descripcion" class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">{{ descripcion }}</p>
      </div>
      <div v-if="$slots.default" class="flex flex-wrap gap-2 sm:justify-end">
        <slot />
      </div>
    </div>
    <VentanaDeAyuda
      v-if="ayuda"
      :abierta="ayudaAbierta"
      :titulo="titulo"
      :ayuda="ayuda"
      @cerrar="ayudaAbierta = false"
    />
  </header>
</template>
