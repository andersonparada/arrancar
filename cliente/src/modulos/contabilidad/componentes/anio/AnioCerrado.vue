<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck, RotateCcw } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import { adondeFue } from '../../composables/logica-del-anio';
import type { CierreDelAnio } from '../../servicios/ejercicios.api';

/** Un año cerrado: cómo terminó, sus partidas, el balance antes del cierre y reabrirlo si se puede. */
const props = defineProps<{ cierre: CierreDelAnio; reabrible: boolean; comoReabrir: string }>();
const emit = defineEmits<{ reabrir: [] }>();

const partidas = computed(() =>
  [
    { id: props.cierre.partidaDeCierreId, texto: 'Ver la partida de cierre' },
    { id: props.cierre.partidaDeTrasladoId, texto: 'Ver la partida que trasladó el resultado' },
  ].filter((partida) => partida.id !== null),
);
const titulo = computed(() => {
  const resultado = Number(props.cierre.resultado);
  if (props.cierre.resultado === null) return '';
  return `${resultado < 0 ? 'Pérdida' : 'Ganancia'} del año: ${formatearMonto(Math.abs(resultado))}`;
});
</script>

<template>
  <TarjetaBase class="space-y-3">
    <p class="flex items-center gap-2 font-semibold text-campo-800 dark:text-campo-300">
      <CircleCheck class="size-5 shrink-0" aria-hidden="true" />
      <span class="min-w-0">
        {{ cierre.definitivo ? 'Año cerrado y definitivo' : 'Año cerrado' }}
        <span v-if="cierre.cerradoEn" class="font-normal">el {{ formatearFechaHora(cierre.cerradoEn) }}</span>
      </span>
    </p>
    <p v-if="titulo" class="text-2xl font-semibold tabular-nums">{{ titulo }}</p>
    <p v-if="adondeFue(cierre)" class="text-sm">{{ adondeFue(cierre) }}</p>
    <ul class="space-y-1 text-sm">
      <li v-for="partida in partidas" :key="partida.texto" v-permiso="'contabilidad.partidas.ver'">
        <RouterLink
          :to="{ name: 'contabilidad.partidas.ficha', params: { partidaId: partida.id ?? '' } }"
          class="font-medium underline underline-offset-2"
        >
          {{ partida.texto }}
        </RouterLink>
      </li>
      <li v-permiso="'contabilidad.reportes.ver'">
        <RouterLink
          :to="{
            name: 'contabilidad.reportes.balance',
            query: { hasta: `${cierre.ejercicio}-12-31`, antesDelCierre: 'true' },
          }"
          class="font-medium underline underline-offset-2"
        >
          Balance de comprobación antes del cierre
        </RouterLink>
      </li>
    </ul>
    <p v-if="comoReabrir" class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="note">
      {{ comoReabrir }}
    </p>
    <div v-if="reabrible" v-permiso="'contabilidad.ejercicios.reabrir'" class="flex justify-end">
      <BotonBase variante="secundario" :icono="RotateCcw" @click="emit('reabrir')">Reabrir el año</BotonBase>
    </div>
  </TarjetaBase>
</template>
