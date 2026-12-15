<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { NOMBRES_DE_TIPO, ORDEN_DE_TIPOS } from '../../composables/conceptos/naturalezas';
import type { FiltrosDeConceptos } from '../../composables/conceptos/filtros-de-conceptos';

/** Buscar por código o nombre, ver solo un tipo y mostrar o no los inactivos. */
const filtros = defineModel<FiltrosDeConceptos>({ required: true });

const tipos = [
  { valor: null, texto: 'Todos los tipos' },
  ...ORDEN_DE_TIPOS.map((tipo) => ({ valor: tipo, texto: NOMBRES_DE_TIPO[tipo] })).sort((a, b) =>
    a.texto.localeCompare(b.texto, 'es'),
  ),
];
</script>

<template>
  <div class="mb-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end" role="search">
    <CampoTexto v-model="filtros.texto" etiqueta="Buscar" tipo="search" placeholder="Código o nombre" />
    <CampoSelector v-model="filtros.tipo" etiqueta="Tipo" :opciones="tipos" />
    <CampoInterruptor v-model="filtros.conInactivos" etiqueta="Ver inactivos" />
  </div>
</template>
