<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { GrupoDeDinero } from '../../servicios/dinero.api';

/** Un total por origen y, si se puede ver, de qué se compone. */
defineProps<{ titulo: string; explicacion: string; grupos: GrupoDeDinero[] }>();
</script>

<template>
  <details
    v-if="grupos.length"
    class="rounded-2xl bg-white p-4 text-sm ring-1 ring-tierra-200/70 print:hidden dark:bg-tierra-800/60 dark:ring-tierra-700"
  >
    <summary class="cursor-pointer text-base font-semibold">{{ titulo }}</summary>
    <p class="mt-1">{{ explicacion }}</p>
    <div v-for="grupo in grupos" :key="grupo.titulo" class="mt-2">
      <h3 class="flex justify-between gap-3 font-medium">
        <span>{{ grupo.titulo }}</span
        ><span class="tabular-nums">{{ formatearMonto(grupo.total) }}</span>
      </h3>
      <ul v-if="grupo.detalle">
        <li v-for="parte in grupo.detalle" :key="parte.nombre" class="flex justify-between gap-3">
          <span class="min-w-0 wrap-break-word">{{ parte.nombre }}</span>
          <span class="tabular-nums">{{ formatearMonto(parte.monto) }}</span>
        </li>
      </ul>
    </div>
  </details>
</template>
