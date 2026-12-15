<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import type { FilaDeAsistencia } from '../../composables/novedades/edicion-de-asistencia';
import { NOMBRES_DE_MARCA, type Marca } from '../../composables/novedades/novedades-de-captura';

/** Una persona de la cuadrilla: tres botones grandes (día, medio día, faltó) y, aparte, horas extra y unidades. */
const fila = defineModel<FilaDeAsistencia>({ required: true });

const MARCAS: Marca[] = ['dia', 'medio', 'ausencia'];
const ESTILOS: Record<Marca, string> = {
  dia: 'bg-campo-700 text-white ring-campo-700',
  medio: 'bg-campo-200 text-campo-900 ring-campo-300 dark:bg-campo-800 dark:text-campo-100 dark:ring-campo-600',
  ausencia: 'bg-red-700 text-white ring-red-700',
};

/** Tocar la marca elegida la quita: así se corrige un toque equivocado sin otro botón. */
function elegir(marca: Marca): void {
  fila.value.marca = fila.value.marca === marca ? null : marca;
}
</script>

<template>
  <article class="rounded-2xl bg-white p-3 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700">
    <div class="mb-2 flex items-center justify-between gap-2">
      <h3 class="min-w-0 truncate font-medium">{{ fila.nombre }}</h3>
      <span
        v-if="fila.yaRegistrado"
        class="flex shrink-0 items-center gap-1 text-xs text-tierra-600 dark:text-tierra-300"
      >
        <Lock class="size-3.5" aria-hidden="true" />
        Ya anotado: {{ NOMBRES_DE_MARCA[fila.yaRegistrado].toLowerCase() }}
      </span>
    </div>
    <div v-if="!fila.yaRegistrado" class="space-y-2">
      <div class="grid grid-cols-3 gap-2" role="group" :aria-label="`Asistencia de ${fila.nombre}`">
        <button
          v-for="marca in MARCAS"
          :key="marca"
          type="button"
          class="min-h-12 rounded-xl px-2 text-sm font-medium ring-1 ring-tierra-300 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-600"
          :class="fila.marca === marca ? ESTILOS[marca] : 'bg-white dark:bg-tierra-900'"
          :aria-pressed="fila.marca === marca"
          @click="elegir(marca)"
        >
          {{ NOMBRES_DE_MARCA[marca] }}
        </button>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="text-xs text-tierra-600 dark:text-tierra-300">
          Horas extra
          <input
            v-model="fila.extras.horas"
            inputmode="decimal"
            class="mt-0.5 block min-h-11 w-full rounded-lg border border-tierra-300 bg-white p-2 text-base text-tierra-900 dark:border-tierra-600 dark:bg-tierra-900 dark:text-white"
          />
        </label>
        <label class="text-xs text-tierra-600 dark:text-tierra-300">
          Unidades
          <input
            v-model="fila.extras.unidades"
            inputmode="decimal"
            class="mt-0.5 block min-h-11 w-full rounded-lg border border-tierra-300 bg-white p-2 text-base text-tierra-900 dark:border-tierra-600 dark:bg-tierra-900 dark:text-white"
          />
        </label>
      </div>
    </div>
  </article>
</template>
