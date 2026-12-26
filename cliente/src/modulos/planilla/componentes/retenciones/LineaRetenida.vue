<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { estaFrenada } from '../../composables/retenciones/grupos-de-retencion';
import { explicacionesDeLaLinea, sePuedePedirLiberacion } from '../../composables/retenciones/textos-de-retenciones';
import type { Retencion } from '../../servicios/retenciones.tipos';

/** Un período retenido, con lo que queda por pagar y por qué algo está frenado. */
defineProps<{ linea: Retencion; esEmbargo: boolean }>();
const emit = defineEmits<{ liberar: [] }>();
</script>

<template>
  <li class="space-y-1 py-2 text-sm">
    <p class="flex flex-wrap justify-between gap-x-3">
      <span class="min-w-0 wrap-break-word">
        {{ linea.trabajador.nombre ?? 'Trabajador' }}, del {{ formatearFecha(linea.periodoDesde) }} al
        {{ formatearFecha(linea.periodoHasta) }}
      </span>
      <span class="tabular-nums">
        Por pagar {{ linea.porPagar === null ? '—' : formatearMonto(linea.porPagar) }}
        <template v-if="estaFrenada(linea)"
          >(en disputa {{ linea.frenado === null ? '—' : formatearMonto(linea.frenado) }})</template
        >
      </span>
    </p>
    <p v-for="texto in explicacionesDeLaLinea(linea)" :key="texto" class="text-amber-800 dark:text-amber-200">
      {{ texto }}
    </p>
    <span
      v-if="esEmbargo && sePuedePedirLiberacion(linea)"
      v-permiso="'planilla.retenciones.solicitar_liberacion'"
      class="contents"
    >
      <BotonBase variante="secundario" @click="emit('liberar')">Pedir liberación</BotonBase>
    </span>
  </li>
</template>
