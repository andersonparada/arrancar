<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { arregloDelHecho, nombreDelHecho } from '../../composables/reportes/hechos-sin-partida';
import { seResuelveAMano } from '../../composables/reportes/resolucion-de-hecho';
import type { HechoSinPartida } from '../../servicios/reportes.api';

/** Lo que no llegó a ser partida: lo que falló o espera, lo que no la lleva (con su motivo) y lo que no llegó a hecho. */
defineProps<{ hechos: HechoSinPartida[] }>();
const emit = defineEmits<{ resolver: [hecho: HechoSinPartida] }>();

const TONOS = { con_error: 'rojo', pendiente: 'trigo', sin_procesar: 'tierra', sin_partida: 'tierra' } as const;
const ESTADOS = {
  con_error: 'Con error',
  pendiente: 'Pendiente',
  sin_procesar: 'Sin procesar',
  sin_partida: 'No lleva partida',
} as const;
const ORIGENES = { hecho: 'Hecho contable', evento: 'Evento del módulo' } as const;
</script>

<template>
  <ul class="grid grid-cols-1 gap-3 lg:grid-cols-2 print:grid-cols-1">
    <li
      v-for="hecho in hechos"
      :key="`${hecho.origen}-${hecho.eventoId}`"
      class="rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700 print:break-inside-avoid print:ring-0"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <p class="min-w-0 font-semibold">{{ nombreDelHecho(hecho.nombre) }}</p>
        <InsigniaBase :tono="TONOS[hecho.estado]">{{ ESTADOS[hecho.estado] }}</InsigniaBase>
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ formatearFecha(hecho.fecha) }} · {{ ORIGENES[hecho.origen] }}
      </p>
      <p v-if="hecho.errorDetalle || hecho.errorCodigo" class="mt-2 break-words text-sm">
        <span class="font-medium">Motivo:</span> {{ hecho.errorDetalle ?? hecho.errorCodigo }}
      </p>
      <div v-if="seResuelveAMano(hecho)" v-permiso="'contabilidad.hechos.resolver'" class="mt-3 print:hidden">
        <BotonBase variante="secundario" @click="emit('resolver', hecho)">Marcar resuelto</BotonBase>
      </div>
      <RouterLink
        v-if="arregloDelHecho(hecho.errorCodigo)"
        v-permiso="arregloDelHecho(hecho.errorCodigo)!.permiso"
        :to="{ name: arregloDelHecho(hecho.errorCodigo)!.ruta }"
        class="mt-2 inline-block text-sm font-medium text-campo-800 underline dark:text-campo-300 print:hidden"
      >
        {{ arregloDelHecho(hecho.errorCodigo)!.texto }}
      </RouterLink>
    </li>
  </ul>
</template>
