<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import {
  opcionesDeSituacion,
  type FiltrosDeLaListaDeTraslados,
} from '../../composables/traslados/filtros-de-traslados';

/** Situación (por defecto, lo que falta recibir), bodega de origen y de destino, y fechas de salida. */
defineProps<{ opcionesDeBodegas: OpcionDeRegistro[]; conBodegas: boolean }>();
const filtros = defineModel<FiltrosDeLaListaDeTraslados>({ required: true });
</script>

<template>
  <form class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="search" @submit.prevent>
    <CampoSelector v-model="filtros.situacion" etiqueta="Situación" :opciones="opcionesDeSituacion" />
    <template v-if="conBodegas">
      <CampoSelector v-model="filtros.origenId" etiqueta="Sale de" :opciones="opcionesDeBodegas" />
      <CampoSelector v-model="filtros.destinoId" etiqueta="Va a" :opciones="opcionesDeBodegas" />
    </template>
    <CampoTexto v-model="filtros.desde" etiqueta="Salió desde" tipo="date" />
    <CampoTexto v-model="filtros.hasta" etiqueta="Salió hasta" tipo="date" />
  </form>
</template>
