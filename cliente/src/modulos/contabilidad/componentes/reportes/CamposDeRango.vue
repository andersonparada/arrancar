<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';

/** Las dos fechas de un rango; el error de cada una sale debajo de ella con cómo corregirlo. */
defineProps<{ errores: Record<string, string | undefined>; requerido?: boolean }>();
const desde = defineModel<string>('desde', { required: true });
const hasta = defineModel<string>('hasta', { required: true });
</script>

<template>
  <CampoTexto v-model="desde" etiqueta="Desde" tipo="date" :requerido="requerido" :error="errores.desde" />
  <CampoTexto v-model="hasta" etiqueta="Hasta" tipo="date" :requerido="requerido" :error="errores.hasta" />
</template>
