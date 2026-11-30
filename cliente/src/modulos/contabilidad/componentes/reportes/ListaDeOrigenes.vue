<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { rotular } from '../../composables/reportes/filtros-de-reporte';
import type { PartidaDeUnOrigen } from '../../servicios/reportes.api';
import { ESTADOS_DE_PARTIDA, TIPOS_DE_PARTIDA } from '../../textos';

/** Qué partida hizo cada documento; las reversas se marcan. */
defineProps<{ origenes: PartidaDeUnOrigen[] }>();
const puedeAbrir = usarSesion().puede('contabilidad.partidas.ver');
const estado = (clave: string): string =>
  ESTADOS_DE_PARTIDA[clave as keyof typeof ESTADOS_DE_PARTIDA] ?? rotular(clave);
</script>

<template>
  <ul class="grid grid-cols-1 gap-3 lg:grid-cols-2 print:grid-cols-1">
    <li
      v-for="origen in origenes"
      :key="origen.partidaId"
      class="rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700 print:break-inside-avoid print:ring-0"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <p class="min-w-0 font-semibold">
          <RouterLink
            v-if="puedeAbrir"
            :to="{ name: 'contabilidad.partidas.ficha', params: { partidaId: origen.partidaId } }"
            class="underline-offset-2 hover:underline"
          >
            Partida {{ origen.numero ?? 'sin número' }}
          </RouterLink>
          <template v-else>Partida {{ origen.numero ?? 'sin número' }}</template>
        </p>
        <div class="flex gap-1.5">
          <InsigniaBase v-if="origen.esReversa" tono="trigo">Reversa</InsigniaBase>
          <InsigniaBase>{{ estado(origen.estado) }}</InsigniaBase>
        </div>
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{ formatearFecha(origen.fecha) }} · {{ TIPOS_DE_PARTIDA[origen.tipo] }} · {{ rotular(origen.modulo) }}
      </p>
      <p class="mt-1 text-sm">{{ origen.glosa }}</p>
      <p class="mt-1 text-sm font-medium tabular-nums">{{ formatearMonto(origen.total) }}</p>
    </li>
  </ul>
</template>
