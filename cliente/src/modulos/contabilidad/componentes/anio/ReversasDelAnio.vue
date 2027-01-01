<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReversaDelAnio } from '../../servicios/ejercicios.api';

/** Después de reabrir: lo del año que quedó anotado en uno posterior y contaría dos veces si se corrige (M4). */
defineProps<{ ejercicio: number; reversas: ReversaDelAnio[] }>();
const vePartidas = usarSesion().puede('contabilidad.partidas.ver');
const textoDe = ({ fecha, glosa }: ReversaDelAnio) => `${formatearFecha(fecha)} · ${glosa ?? 'Partida'}`;
</script>

<template>
  <TarjetaBase class="space-y-2" role="status">
    <p class="flex gap-2 text-sm font-medium">
      <TriangleAlert class="mt-0.5 size-4 shrink-0 text-trigo-500" aria-hidden="true" />
      Estas anulaciones y costos de {{ ejercicio }} se anotaron en un año posterior, contra «Ajustes de ejercicios
      anteriores». Muéstreselos a su contador antes de corregir {{ ejercicio }}: si lo corrige y no compensa estas
      partidas, contarán dos veces.
    </p>
    <ul class="space-y-1 text-sm">
      <li v-for="reversa in reversas" :key="reversa.partidaId" class="wrap-break-word">
        <RouterLink
          v-if="vePartidas"
          :to="{ name: 'contabilidad.partidas.ficha', params: { partidaId: reversa.partidaId } }"
          class="underline underline-offset-2"
        >
          {{ textoDe(reversa) }}
        </RouterLink>
        <span v-else>{{ textoDe(reversa) }}</span>
        <span v-if="reversa.total !== null" class="tabular-nums"> · {{ formatearMonto(reversa.total) }}</span>
      </li>
    </ul>
  </TarjetaBase>
</template>
