<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EstadoDelFiltro, FiltrosDeTrabajadores } from '../../composables/trabajadores/filtros-de-trabajadores';

/** Buscar por nombre o código, ver activos, inactivos o todos, y quedarse con quienes tienen datos por completar. */
const filtros = defineModel<FiltrosDeTrabajadores>({ required: true });

const estados: { valor: EstadoDelFiltro; texto: string }[] = [
  { valor: 'activos', texto: 'Solo activos' },
  { valor: 'inactivos', texto: 'Solo inactivos' },
  { valor: 'todos', texto: 'Todos' },
];
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end" role="search">
    <CampoTexto v-model="filtros.texto" etiqueta="Buscar" tipo="search" placeholder="Nombre o código" />
    <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="estados" />
    <CampoInterruptor v-model="filtros.soloIncompletos" etiqueta="Solo datos incompletos" />
  </div>
</template>
