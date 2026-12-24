<script setup lang="ts">
import { useId } from 'vue';
import { RouterLink } from 'vue-router';
import { ChevronRight } from 'lucide-vue-next';
import type { GrupoVisible } from '../../menu/construir-menu';

/** Un bloque cerrado por módulo, con sus secciones como en el menú. */
defineProps<{ modulos: GrupoVisible[] }>();
const id = useId();
const cuantas = ({ secciones }: GrupoVisible) => {
  const total = secciones.reduce((suma, seccion) => suma + seccion.entradas.length, 0);
  return total === 1 ? '1 pantalla' : `${total} pantallas`;
};
</script>

<template>
  <section :aria-labelledby="id">
    <h2 :id="id" class="mt-8 mb-3 text-sm font-semibold tracking-wider text-tierra-600 uppercase dark:text-tierra-300">
      Todas las pantallas
    </h2>
    <div class="grid items-start gap-2 lg:grid-cols-2">
      <details
        v-for="modulo in modulos"
        :key="modulo.clave"
        class="group rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
      >
        <summary class="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4">
          <component :is="modulo.icono" class="size-5 text-campo-700 dark:text-campo-300" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-sm font-semibold break-words">{{ modulo.titulo }}</span>
          <span class="text-xs text-tierra-600 dark:text-tierra-300">{{ cuantas(modulo) }}</span>
          <ChevronRight class="size-4 transition group-open:rotate-90" aria-hidden="true" />
        </summary>
        <div v-for="seccion in modulo.secciones" :key="seccion.clave" class="px-4 pb-3">
          <h3 v-if="modulo.conSecciones" class="text-xs font-semibold text-tierra-600 uppercase dark:text-tierra-300">
            {{ seccion.titulo }}
          </h3>
          <ul class="grid gap-x-3 sm:grid-cols-2">
            <li v-for="entrada in seccion.entradas" :key="entrada.ruta">
              <RouterLink
                :to="entrada.ruta"
                class="block rounded-lg px-2 py-2 text-sm hover:bg-campo-50 dark:hover:bg-tierra-700"
              >
                {{ entrada.titulo }}
              </RouterLink>
            </li>
          </ul>
        </div>
      </details>
    </div>
  </section>
</template>
