<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDeLoQueAmpara } from '../../composables/cobros/recibo-de-cobro';
import type { LineaDeCobro } from '../../servicios/tipos-de-cobros';

/** Lo que el cobro rebajó de cada factura, en dinero o en retenciones; lo que se soltó se ve tachado y dicho en texto. */
defineProps<{
  titulo: string;
  lineas: LineaDeCobro[];
  vacio: string;
  quitable?: boolean;
  /** Cómo se llama el botón para quien usa lector de pantalla, antes del documento. */
  etiquetaDeQuitar?: string;
}>();
defineEmits<{ quitar: [linea: LineaDeCobro] }>();
</script>

<template>
  <section class="space-y-2">
    <h2 class="font-semibold">{{ titulo }}</h2>
    <p v-if="lineas.length === 0" class="text-sm text-tierra-600 dark:text-tierra-300">{{ vacio }}</p>
    <ul
      v-else
      class="divide-y divide-tierra-200 rounded-xl ring-1 ring-tierra-200 dark:divide-tierra-700 dark:ring-tierra-700"
    >
      <li
        v-for="linea in lineas"
        :key="linea.id"
        class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-3 text-sm"
      >
        <span class="min-w-0 break-words" :class="{ 'line-through opacity-70': !linea.vigente }">
          {{ textoDeLoQueAmpara(linea) }}
          <span v-if="!linea.vigente" class="no-underline">(ya no cuenta)</span>
        </span>
        <span class="flex items-center gap-3">
          <strong>{{ formatearMonto(linea.monto) }}</strong>
          <BotonBase
            v-if="quitable && linea.vigente"
            variante="secundario"
            pequeno
            :aria-label="`${etiquetaDeQuitar ?? 'Quitar lo pagado de'} ${textoDeLoQueAmpara(linea)}`"
            @click="$emit('quitar', linea)"
          >
            Quitar
          </BotonBase>
        </span>
      </li>
    </ul>
  </section>
</template>
