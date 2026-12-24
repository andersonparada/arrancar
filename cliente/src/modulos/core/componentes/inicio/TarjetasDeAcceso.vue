<script setup lang="ts">
import { useId } from 'vue';
import { RouterLink } from 'vue-router';
import type { Acceso } from '../../menu/accesos-de-inicio';

/** Las pantallas de uso diario, en tarjetas grandes con el nombre de su módulo. */
defineProps<{ titulo: string; accesos: Acceso[] }>();
const id = useId();
</script>

<template>
  <section :aria-labelledby="id">
    <h2 :id="id" class="mt-8 mb-3 text-sm font-semibold tracking-wider text-tierra-600 uppercase dark:text-tierra-300">
      {{ titulo }}
    </h2>
    <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      <li v-for="{ entrada, modulo } in accesos" :key="entrada.ruta" class="flex min-w-0">
        <RouterLink
          :to="entrada.ruta"
          class="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 transition hover:ring-campo-400 dark:bg-tierra-800/60 dark:ring-tierra-700"
        >
          <component :is="entrada.icono" class="size-6 text-campo-700 dark:text-campo-300" aria-hidden="true" />
          <span class="break-words">
            <span class="block text-sm font-medium">{{ entrada.titulo }}</span>
            <span class="block text-xs text-tierra-600 dark:text-tierra-300">{{ modulo }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
