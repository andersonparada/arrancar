<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { notaDelFaltante, textoDelFaltante } from '../../composables/embargos/correccion-de-clase';
import type { FaltanteDeAlimentos } from '../../servicios/embargos-de-clase.tipos';

/** Lo que se informa al juzgado: período por período, lo que se retuvo, lo que tocaba y lo que faltó. */
const props = defineProps<{ faltante: FaltanteDeAlimentos }>();
const texto = computed(() => textoDelFaltante(props.faltante));
const nota = computed(() => notaDelFaltante(props.faltante));
</script>

<template>
  <div v-if="texto" class="space-y-2">
    <p class="rounded-xl bg-amber-100 p-3 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">{{ texto }}</p>
    <table class="w-full table-fixed text-right text-xs tabular-nums sm:text-sm">
      <caption class="sr-only">
        Lo que faltó retener en cada período
      </caption>
      <thead class="text-tierra-500">
        <tr>
          <th scope="col" class="py-1 pr-2 text-left font-medium">Período</th>
          <th scope="col" class="py-1 pr-2 font-medium">Se retuvo</th>
          <th scope="col" class="py-1 pr-2 font-medium">Le tocaba</th>
          <th scope="col" class="py-1 font-medium">Faltó</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="linea in faltante.lineas"
          :key="linea.lineaId"
          class="border-t border-tierra-100 dark:border-tierra-800"
        >
          <th scope="row" class="py-1 pr-2 text-left font-normal">
            del {{ formatearFecha(linea.periodoDesde) }} al {{ formatearFecha(linea.periodoHasta) }}
          </th>
          <td class="py-1 pr-2 wrap-break-word">{{ formatearMonto(linea.retenido) }}</td>
          <td class="py-1 pr-2 wrap-break-word">{{ formatearMonto(linea.leTocaba) }}</td>
          <td class="py-1 wrap-break-word">{{ formatearMonto(linea.falto) }}</td>
        </tr>
      </tbody>
      <tfoot class="font-semibold">
        <tr class="border-t border-tierra-200 dark:border-tierra-700">
          <th scope="row" colspan="3" class="py-1 pr-2 text-left">Total que faltó</th>
          <td class="py-1 wrap-break-word">{{ formatearMonto(faltante.total) }}</td>
        </tr>
      </tfoot>
    </table>
    <p v-if="nota" class="text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
  </div>
</template>
