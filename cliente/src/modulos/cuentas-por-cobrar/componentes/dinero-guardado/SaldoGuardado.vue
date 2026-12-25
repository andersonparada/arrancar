<script setup lang="ts">
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';

/** Lo que debe haber hoy según lo anotado. Solo lo ve quien ve los saldos. */
defineProps<{ efectivo: string; cheques: string }>();
</script>

<template>
  <TarjetaBase>
    <p class="text-sm text-tierra-600 dark:text-tierra-300">Según lo anotado, hoy debe haber en efectivo</p>
    <p class="text-2xl font-semibold">{{ formatearMonto(efectivo) }}</p>
    <p v-if="/[1-9]/.test(cheques)" class="text-sm">Además, en cheques: {{ formatearMonto(cheques) }}</p>
  </TarjetaBase>
</template>
