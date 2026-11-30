<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { ejerciciosParaElegir, type FiltrosDeEstado, type TipoDeFiltro } from '../composables/estados-de-pantalla';

/** Lo que se pide para ver un estado: un corte, un rango de fechas o un ejercicio. */
defineProps<{ tipo: TipoDeFiltro; error: string | null }>();
const filtros = defineModel<FiltrosDeEstado>({ required: true });
const ejercicios = ejerciciosParaElegir(new Date().getFullYear());
</script>

<template>
  <form class="grid gap-4 sm:grid-cols-2 lg:max-w-2xl" novalidate @submit.prevent>
    <CampoTexto v-if="tipo === 'corte'" v-model="filtros.corte" tipo="date" etiqueta="Fecha de corte" requerido />
    <template v-else-if="tipo === 'rango'">
      <CampoTexto v-model="filtros.desde" tipo="date" etiqueta="Desde" requerido />
      <CampoTexto v-model="filtros.hasta" tipo="date" etiqueta="Hasta" requerido />
    </template>
    <CampoSelector v-else v-model="filtros.ejercicio" etiqueta="Ejercicio" requerido :opciones="ejercicios" />
    <p v-if="error" class="text-sm text-red-700 sm:col-span-2 dark:text-red-400" role="alert">{{ error }}</p>
  </form>
</template>
