<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { NOMBRES_DE_CLASE, type FiltrosDeCuadrillas } from '../../composables/cuadrillas/detalles-de-cuadrilla';

/** Buscar por nombre, localidad, encargado o contratista; ver una clase y mostrar o no las cerradas. */
const filtros = defineModel<FiltrosDeCuadrillas>({ required: true });

const clases = [
  { valor: null, texto: 'Todas las clases' },
  { valor: 'propia' as const, texto: NOMBRES_DE_CLASE.propia },
  { valor: 'contratista' as const, texto: NOMBRES_DE_CLASE.contratista },
];
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end" role="search">
    <CampoTexto v-model="filtros.texto" etiqueta="Buscar" tipo="search" placeholder="Nombre, encargado, localidad" />
    <CampoSelector v-model="filtros.clase" etiqueta="Clase" :opciones="clases" />
    <CampoInterruptor v-model="filtros.conCerradas" etiqueta="Ver cerradas" />
  </div>
</template>
