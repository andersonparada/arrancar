<script setup lang="ts">
import { computed } from 'vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { LADOS_DE_SALDO, partirSaldo } from '../../composables/reportes/filtros-de-reporte';

/** Un saldo con signo como «1,200.00 D» o «80.00 A»; el lector de pantalla oye «deudor» o «acreedor». */
const props = defineProps<{ saldo: string }>();
const partes = computed(() => partirSaldo(props.saldo));
</script>

<template>
  <span class="whitespace-nowrap tabular-nums">
    {{ formatearMonto(partes.monto) }}
    <template v-if="partes.lado">
      <span aria-hidden="true" class="text-xs text-tierra-500 dark:text-tierra-300">{{ partes.lado }}</span>
      <span class="sr-only">{{ LADOS_DE_SALDO[partes.lado] }}</span>
    </template>
  </span>
</template>
