<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';

/**
 * Debajo de un monto en moneda extranjera: lo que equivale en quetzales al tipo con que se registró. Los quetzales no
 * lo muestran; con `aplica` en falso (la columna del monto está vacía) tampoco.
 */
withDefaults(defineProps<{ moneda: string; enQuetzales: string; aplica?: boolean }>(), { aplica: true });
</script>

<template>
  <span v-if="aplica && moneda !== MONEDA_BASE" class="block text-xs font-normal text-tierra-500 no-underline">
    ≈ {{ formatearMonto(enQuetzales) }}
  </span>
</template>
