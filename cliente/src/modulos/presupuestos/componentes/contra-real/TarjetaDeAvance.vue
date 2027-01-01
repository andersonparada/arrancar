<script setup lang="ts">
import { CircleAlert } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { nombreDeMes, type Avance } from '../../composables/contra-real/avance';

/** Cómo va un rubro (o el total de una sección): lo que queda en grande, la barra y, al tocar, mes por mes. */
defineProps<{ avance: Avance; destacada?: boolean }>();
const TONOS = {
  bien: 'text-campo-700 dark:text-campo-300',
  mal: 'text-red-700 dark:text-red-300',
  neutro: 'text-tierra-700 dark:text-tierra-200',
};
</script>

<template>
  <TarjetaBase class="min-w-0 space-y-2 print:break-inside-avoid">
    <component :is="destacada ? 'h3' : 'h4'" class="font-medium wrap-break-word">
      {{ destacada ? `Total de ${avance.nombre.toLowerCase()}` : avance.nombre }}
    </component>
    <p
      class="flex items-center gap-1.5 font-semibold tabular-nums"
      :class="[TONOS[avance.tono], destacada && 'text-xl']"
    >
      <CircleAlert v-if="avance.tono === 'mal'" class="size-5 shrink-0" aria-hidden="true" />
      <span class="wrap-break-word">{{ avance.frase }}</span>
    </p>
    <template v-if="avance.porcentaje !== null && avance.real !== null">
      <div aria-hidden="true" class="h-2 overflow-hidden rounded-full bg-tierra-200 dark:bg-tierra-700 print:border">
        <div
          class="h-full rounded-full"
          :class="avance.tono === 'mal' ? 'bg-red-600' : 'bg-campo-600'"
          :style="{ width: `${avance.porcentaje}%` }"
        />
      </div>
      <p class="text-sm tabular-nums">
        {{ avance.palabras.hecho }} {{ formatearMonto(avance.real) }} de {{ formatearMonto(avance.presupuestado) }}
      </p>
    </template>
    <p v-else-if="Number(avance.presupuestado)" class="text-sm tabular-nums">
      Presupuestado {{ formatearMonto(avance.presupuestado) }}
    </p>
    <p v-for="nota in avance.notas" :key="nota" class="text-xs text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
    <ul v-if="avance.detalle.length" class="text-xs text-tierra-600 dark:text-tierra-300">
      <li v-for="parte in avance.detalle" :key="parte.nombre" class="wrap-break-word">
        {{ parte.nombre }}: {{ formatearMonto(parte.monto) }}
      </li>
    </ul>
    <details v-if="avance.meses.length">
      <summary class="cursor-pointer py-1 text-sm font-medium">Mes por mes</summary>
      <ul class="mt-1 divide-y divide-tierra-200 text-sm dark:divide-tierra-700">
        <li v-for="m in avance.meses" :key="m.mes" class="py-1.5">
          <span class="font-medium">{{ nombreDeMes(m.mes) }}</span>
          <span class="block tabular-nums">
            {{ avance.palabras.hecho }} {{ formatearMonto(m.real) }} de {{ formatearMonto(m.presupuestado) }}
          </span>
          <span v-if="Number(m.pedido)" class="block tabular-nums">Pedido {{ formatearMonto(m.pedido!) }}</span>
        </li>
      </ul>
    </details>
  </TarjetaBase>
</template>
