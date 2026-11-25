<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { FiltrosDeLaListaDeAjustes } from '../../composables/ajustes/usar-lista-de-ajustes';
import { opcionesDeEtiquetas } from '../../composables/compartido/etiquetas';
import { ETIQUETAS_DE_ESTADO_DE_AJUSTE } from '../../composables/ajustes/textos-de-ajuste';

/** Estado, bodega y fechas de la lista de ajustes. */
defineProps<{ opcionesDeBodegas: OpcionDeRegistro[]; conBodegas: boolean }>();
const filtros = defineModel<FiltrosDeLaListaDeAjustes>({ required: true });
const opcionesDeEstado = opcionesDeEtiquetas(ETIQUETAS_DE_ESTADO_DE_AJUSTE, 'Todos los estados');
</script>

<template>
  <form class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" @submit.prevent>
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="opcionesDeEstado" />
    <CampoSelector v-if="conBodegas" v-model="filtros.bodegaId" etiqueta="Bodega" :opciones="opcionesDeBodegas" />
    <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
    <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
  </form>
</template>
