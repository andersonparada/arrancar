<script setup lang="ts">
import { BookCheck } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { rutaDelAnio } from '../../composables/arreglos-del-anio';
import { recordatorioDeLibros, TEXTO_DE_LA_TARJETA } from '../../composables/logica-del-anio';

/** «Cerrar el año»: sale desde el 1 de enero siguiente mientras el año no esté cerrado. */
defineProps<{ ejercicio: number; hoy: string }>();
</script>

<template>
  <TarjetaBase class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div class="min-w-0 space-y-1">
      <h2 class="text-xl font-semibold">Cerrar el año {{ ejercicio }}</h2>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ TEXTO_DE_LA_TARJETA }}</p>
      <p
        v-if="recordatorioDeLibros(ejercicio, hoy)"
        class="text-sm font-medium text-tierra-900 dark:text-trigo-300"
        role="note"
      >
        {{ recordatorioDeLibros(ejercicio, hoy) }}
      </p>
    </div>
    <RouterLink
      :to="rutaDelAnio(ejercicio)"
      class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-campo-800 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:bg-campo-600 dark:hover:bg-campo-500"
    >
      <BookCheck class="size-4" aria-hidden="true" /> Revisar el año
    </RouterLink>
  </TarjetaBase>
</template>
