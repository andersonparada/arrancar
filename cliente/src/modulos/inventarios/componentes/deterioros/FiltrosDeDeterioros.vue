<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { opcionesDeEtiquetas } from '../../composables/compartido/etiquetas';
import { ETIQUETAS_DE_ESTADO_DE_DETERIORO } from '../../composables/deterioros/detalles-de-deterioro';
import type { FiltrosDeLaListaDeDeterioros } from '../../composables/deterioros/usar-lista-de-deterioros';

/** Artículo, estado y fechas de la lista de deterioros. */
defineProps<{ opcionesDeArticulos: OpcionDeRegistro[]; conArticulos: boolean }>();
const filtros = defineModel<FiltrosDeLaListaDeDeterioros>({ required: true });
const opcionesDeEstado = opcionesDeEtiquetas(ETIQUETAS_DE_ESTADO_DE_DETERIORO, 'Vigentes y anulados');
</script>

<template>
  <form class="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" @submit.prevent>
    <CampoSelector
      v-if="conArticulos"
      v-model="filtros.articuloId"
      etiqueta="Artículo"
      :opciones="opcionesDeArticulos"
    />
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="opcionesDeEstado" />
    <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
    <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
  </form>
</template>
