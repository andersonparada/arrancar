<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Recuperacion } from '../../servicios/tipos-de-castigos';

defineProps<{ recuperaciones: Recuperacion[]; puedeAnular: boolean }>();
defineEmits<{ anular: [recuperacion: Recuperacion] }>();
</script>

<template>
  <ul class="divide-y divide-tierra-200 dark:divide-tierra-700">
    <li v-for="recuperacion in recuperaciones" :key="recuperacion.id" class="flex flex-wrap items-center gap-2 py-2">
      <span class="min-w-0 flex-1 text-sm">
        <span class="block font-medium">
          {{ formatearMonto(recuperacion.monto) }} · {{ formatearFecha(recuperacion.fecha) }}
        </span>
        <span class="block break-words text-tierra-600 dark:text-tierra-300">{{ recuperacion.motivo }}</span>
      </span>
      <InsigniaBase v-if="recuperacion.estado === 'anulado'" tono="rojo">Anulada</InsigniaBase>
      <BotonBase
        v-else-if="puedeAnular"
        variante="fantasma"
        pequeno
        :aria-label="`Anular la recuperación de ${formatearMonto(recuperacion.monto)}`"
        @click="$emit('anular', recuperacion)"
      >
        Anular
      </BotonBase>
    </li>
  </ul>
</template>
