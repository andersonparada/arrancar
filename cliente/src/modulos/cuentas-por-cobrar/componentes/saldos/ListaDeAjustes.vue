<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AjusteDeSaldo } from '../../servicios/tipos-de-saldos';

/** Las diferencias menores perdonadas; las anuladas se ven tachadas y dicho en texto. */
defineProps<{ ajustes: AjusteDeSaldo[]; puedeAnular: boolean }>();
defineEmits<{ anular: [ajuste: AjusteDeSaldo] }>();
</script>

<template>
  <ul class="divide-y divide-tierra-200 rounded-xl ring-1 ring-tierra-200 dark:divide-tierra-700 dark:ring-tierra-700">
    <li
      v-for="ajuste in ajustes"
      :key="ajuste.id"
      class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3 text-sm"
    >
      <span class="min-w-0 break-words" :class="{ 'line-through opacity-70': ajuste.estado !== 'vigente' }">
        {{ formatearFecha(ajuste.fecha) }} · {{ ajuste.motivo }}
        <span v-if="ajuste.estado !== 'vigente'" class="no-underline">(anulada)</span>
      </span>
      <span class="flex items-center gap-3">
        <strong>{{ formatearMonto(ajuste.monto) }}</strong>
        <BotonBase
          v-if="puedeAnular && ajuste.estado === 'vigente'"
          variante="secundario"
          pequeno
          :aria-label="`Anular la diferencia de ${formatearMonto(ajuste.monto)}`"
          @click="$emit('anular', ajuste)"
        >
          Anular
        </BotonBase>
      </span>
    </li>
  </ul>
</template>
