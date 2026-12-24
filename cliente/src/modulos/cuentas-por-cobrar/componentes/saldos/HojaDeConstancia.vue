<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  datosDeLaConstancia,
  EN_BLANCO,
  LEYENDA_DE_LA_CONSTANCIA,
} from '../../composables/saldos/constancia-de-devolucion';
import { tituloDeDevolucion } from '../../composables/saldos/lista-de-devoluciones';
import type { ConstanciaDeDevolucion } from '../../servicios/tipos-de-saldos';

/** La hoja carta que firma quien recibe el dinero. Siempre blanca con letra negra. */
const props = defineProps<{ hoja: ConstanciaDeDevolucion; empresa: string }>();
const datos = computed(() => datosDeLaConstancia(props.hoja));
</script>

<template>
  <article
    class="hoja mx-auto w-full max-w-[8.5in] space-y-4 bg-white p-4 text-black ring-1 ring-tierra-300 sm:p-8 print:max-w-none print:p-0 print:ring-0"
    aria-label="Constancia de devolución"
  >
    <header class="flex flex-wrap items-start justify-between gap-2 border-b-2 border-black pb-2">
      <p class="text-lg font-bold">{{ empresa }}</p>
      <p v-if="hoja.reimpresion" class="text-sm font-semibold uppercase">Reimpresión</p>
    </header>
    <p v-if="hoja.anulada" class="border-4 border-double border-black p-2 text-center text-xl font-bold" role="alert">
      ANULADA
    </p>
    <h2 class="text-xl font-bold">Constancia de {{ tituloDeDevolucion(hoja).toLowerCase() }}</h2>
    <dl class="space-y-1 text-sm">
      <div v-for="dato in datos" :key="dato.etiqueta">
        <dt class="inline font-semibold">{{ dato.etiqueta }}:</dt>
        <dd class="ml-1 inline break-words">{{ dato.valor }}</dd>
      </div>
    </dl>
    <section class="space-y-1">
      <h3 class="text-sm font-bold">Sale de</h3>
      <ul class="text-sm">
        <li
          v-for="origen in hoja.origenes"
          :key="origen.referencia"
          class="flex justify-between gap-4 border-b border-black/30 py-1"
        >
          <span class="min-w-0 break-words">{{ origen.referencia }}</span>
          <span class="shrink-0">{{ formatearMonto(origen.monto) }}</span>
        </li>
      </ul>
    </section>
    <p class="text-sm">Recibí conforme la cantidad indicada, el día ____________________.</p>
    <div class="grid grid-cols-1 gap-x-8 sm:grid-cols-2 print:grid-cols-2">
      <p v-for="campo in EN_BLANCO" :key="campo" class="mt-10 border-t border-black pt-1 text-xs">{{ campo }}</p>
    </div>
    <p class="text-sm font-bold">{{ LEYENDA_DE_LA_CONSTANCIA }}</p>
  </article>
</template>
