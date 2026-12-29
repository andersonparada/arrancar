<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { fraseDelDestino } from '../../composables/logica-del-anio';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { RevisionDelAnio } from '../../servicios/ejercicios.api';

/** Segunda parte: las cifras del año y a dónde va la ganancia o pérdida. */
defineProps<{ revision: RevisionDelAnio }>();
</script>

<template>
  <TarjetaBase class="space-y-3">
    <h2 class="text-lg font-semibold">2. Cómo terminó el año</h2>
    <dl class="divide-y divide-tierra-100 dark:divide-tierra-700">
      <div
        v-for="cifra in revision.cifras"
        :key="cifra.clave"
        class="flex items-baseline justify-between gap-3 py-2"
        :class="{ 'text-lg font-semibold': cifra.clave === 'resultado' }"
      >
        <dt class="min-w-0">{{ cifra.etiqueta }}</dt>
        <dd class="shrink-0 tabular-nums">{{ formatearMonto(cifra.valor) }}</dd>
      </div>
    </dl>
    <p class="rounded-lg bg-tierra-100 p-3 text-sm dark:bg-tierra-800">{{ fraseDelDestino(revision) }}</p>
  </TarjetaBase>
</template>
