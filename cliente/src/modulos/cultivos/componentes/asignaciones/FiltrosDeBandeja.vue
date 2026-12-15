<script setup lang="ts">
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { FiltrosDeBandeja } from '../../servicios/asignaciones.api';

/** Los filtros de la bandeja: una búsqueda por texto y las fechas. */
defineProps<{ hayFiltros: boolean }>();
const emit = defineEmits<{ limpiar: [] }>();
const filtros = defineModel<FiltrosDeBandeja>('filtros', { required: true });
const busqueda = defineModel<string>('busqueda', { required: true });
</script>

<template>
  <div class="mb-4 space-y-3" role="search" aria-label="Filtrar la bandeja">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <CampoTexto v-model="busqueda" etiqueta="Buscar" tipo="search" placeholder="Proveedor, documento o concepto" />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
    </div>
    <BotonBase v-if="hayFiltros" variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">
      Quitar filtros
    </BotonBase>
  </div>
</template>
