<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { lineasGuardadas } from '../../composables/embargos/retenido-de-mas';
import type { LineaDeMas } from '../../servicios/embargos-de-mas.tipos';

/** Bajo un período retenido: lo que se descontó de más, si ya le toca al trabajador o está guardado. */
defineProps<{ deMas: LineaDeMas }>();
const emit = defineEmits<{ devolver: [] }>();
</script>

<template>
  <div v-if="Number(deMas.devolvible) > 0" class="flex flex-wrap items-center gap-2">
    <InsigniaBase tono="rojo">Urgente</InsigniaBase>
    <span class="font-medium">De más: {{ formatearMonto(deMas.devolvible) }}, le toca al trabajador.</span>
    <BotonBase variante="secundario" pequeno @click="emit('devolver')">Devolver lo retenido de más</BotonBase>
  </div>
  <p v-for="linea in lineasGuardadas([deMas])" :key="linea.lineaId" class="text-amber-800 dark:text-amber-200">
    De más, guardado: {{ formatearMonto(linea.deMas) }}. {{ linea.porQue }}
  </p>
</template>
