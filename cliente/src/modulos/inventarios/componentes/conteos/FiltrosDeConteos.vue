<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_ESTADO_DE_CONTEO } from '../../composables/conteos/detalles-de-conteo';
import type { FiltrosDeLaListaDeConteos } from '../../composables/conteos/usar-lista-de-conteos';

/** Estado y bodega de la lista de inventarios físicos. */
defineProps<{ opcionesDeBodegas: OpcionDeRegistro[]; conBodegas: boolean }>();
const filtros = defineModel<FiltrosDeLaListaDeConteos>({ required: true });
</script>

<template>
  <form class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="search" @submit.prevent>
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO_DE_CONTEO" />
    <CampoSelector v-if="conBodegas" v-model="filtros.bodegaId" etiqueta="Bodega" :opciones="opcionesDeBodegas" />
  </form>
</template>
