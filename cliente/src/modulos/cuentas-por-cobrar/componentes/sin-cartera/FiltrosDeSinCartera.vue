<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  OPCIONES_DE_CLASE_SIN_CARTERA,
  type FiltrosDeSinCartera,
} from '../../composables/sin-cartera/edicion-de-sin-cartera';

const filtros = defineModel<FiltrosDeSinCartera>({ required: true });
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-2">
    <CampoTexto v-model="filtros.texto" tipo="search" etiqueta="Buscar por cliente o número" />
    <CampoSelector v-model="filtros.clase" etiqueta="Qué mostrar" :opciones="OPCIONES_DE_CLASE_SIN_CARTERA" />
  </div>
</template>
