<script setup lang="ts">
import { formatearFecha, formatearFechaHora } from '@/modulos/core/utilidades/formato';
import type { Suceso } from '../../composables/orden/historia-de-la-orden';

/** Todo lo que pasó con la orden, lo más reciente primero. */
defineProps<{ sucesos: Suceso[] }>();

const cuando = (valor: string): string => (valor.length > 10 ? formatearFechaHora(valor) : formatearFecha(valor));
</script>

<template>
  <ol class="space-y-2 text-sm" aria-label="Historia de la orden">
    <li v-for="suceso in sucesos" :key="suceso.clave" class="border-l-2 border-tierra-200 pl-3 dark:border-tierra-700">
      <p class="text-xs text-tierra-500">{{ cuando(suceso.cuando) }}</p>
      <p class="wrap-break-word">{{ suceso.texto }}</p>
    </li>
  </ol>
</template>
