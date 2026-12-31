<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Aparte } from '../../composables/contra-real/aparte';
import { TEXTOS_DE_AVISO } from '../../composables/contra-real/textos-de-como-va';
import type { AvisoDelReporte } from '../../servicios/contra-real.api';

/** Debajo de todo: lo que no resta presupuesto y lo que hay que saber para leer las cifras. */
defineProps<{ aparte: Aparte[]; avisos: AvisoDelReporte[] }>();
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase v-for="parte in aparte" :key="parte.clave" class="space-y-1 print:break-inside-avoid">
      <h2 class="font-semibold">{{ parte.titulo }}: {{ formatearMonto(parte.total) }}</h2>
      <p class="text-sm">{{ parte.explicacion }}</p>
      <ul class="text-sm tabular-nums">
        <li v-for="linea in parte.partes" :key="linea" class="wrap-break-word">{{ linea }}</li>
      </ul>
      <p v-for="nota in parte.notas" :key="nota" class="text-xs text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
    </TarjetaBase>
    <section v-if="avisos.length" aria-label="Tenga en cuenta" class="space-y-1 text-sm">
      <h2 class="font-semibold">Tenga en cuenta</h2>
      <ul class="list-disc pl-5">
        <li v-for="aviso in avisos" :key="aviso">{{ TEXTOS_DE_AVISO[aviso] }}</li>
      </ul>
    </section>
  </div>
</template>
