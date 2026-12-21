<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import {
  OPCIONES_DE_CLASE,
  OPCIONES_DE_ESTADO,
  type FiltrosDeDescuentos,
} from '../../composables/descuentos/filtros-de-descuentos';

/** Buscar por persona, clase, juzgado o expediente, y quedarse con una clase o un estado. */
defineProps<{ conBusqueda: boolean }>();
const filtros = defineModel<FiltrosDeDescuentos>({ required: true });
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-3 sm:items-end" role="search">
    <CampoTexto
      v-if="conBusqueda"
      v-model="filtros.texto"
      etiqueta="Buscar"
      tipo="search"
      placeholder="Persona, juzgado o expediente"
    />
    <CampoSelector v-model="filtros.clase" etiqueta="Clase" :opciones="OPCIONES_DE_CLASE" />
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO" />
  </div>
</template>
