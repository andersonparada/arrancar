<script setup lang="ts">
import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Respuesta } from '../../composables/dinero/respuesta';

/** Lo primero que se ve: si alcanza el dinero y en qué mes falta. */
defineProps<{ respuesta: Respuesta; empieza: string }>();
const emit = defineEmits<{ ver: [mes: string] }>();
const ESTILOS = {
  bien: {
    icono: CircleCheck,
    caja: 'ring-campo-600 bg-campo-50 dark:bg-campo-900/30',
    texto: 'text-campo-800 dark:text-campo-200',
  },
  mal: {
    icono: CircleAlert,
    caja: 'ring-red-600 bg-red-50 dark:bg-red-950/40',
    texto: 'text-red-800 dark:text-red-200',
  },
  regular: { icono: TriangleAlert, caja: 'ring-trigo-500 bg-trigo-300/20 dark:bg-trigo-500/10', texto: '' },
};
</script>

<template>
  <section class="space-y-2 rounded-2xl p-4 ring-2" :class="ESTILOS[respuesta.tono].caja" aria-label="Respuesta">
    <h2 class="flex items-start gap-2 text-xl font-semibold" :class="ESTILOS[respuesta.tono].texto">
      <component :is="ESTILOS[respuesta.tono].icono" class="mt-1 size-5 shrink-0" aria-hidden="true" />
      <span class="min-w-0 wrap-break-word">{{ respuesta.titulo }}</span>
    </h2>
    <p class="text-sm font-medium tabular-nums">{{ respuesta.explicacion }}</p>
    <p class="text-sm tabular-nums">Hoy tiene {{ formatearMonto(empieza) }}.</p>
    <ul v-if="respuesta.salvedades.length" class="list-disc space-y-1 pl-5 text-sm">
      <li v-for="salvedad in respuesta.salvedades" :key="salvedad">{{ salvedad }}</li>
    </ul>
    <BotonBase v-if="respuesta.mes" variante="secundario" class="print:hidden" @click="emit('ver', respuesta.mes)">
      Ver {{ formatearMes(respuesta.mes) }}
    </BotonBase>
  </section>
</template>
