<script setup lang="ts">
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { FiltrosDeRepartos } from '../../servicios/repartos.api';

/** Los filtros de los repartos: localidad y fechas. */
defineProps<{ localidades: OpcionDeRegistro[]; hayFiltros: boolean }>();
const emit = defineEmits<{ limpiar: [] }>();
const filtros = defineModel<FiltrosDeRepartos>({ required: true });
</script>

<template>
  <div class="mb-4 space-y-3" role="search" aria-label="Filtrar repartos">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <CampoSelector v-model="filtros.localidadId" etiqueta="Localidad" :opciones="localidades" />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
    </div>
    <BotonBase v-if="hayFiltros" variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">
      Quitar filtros
    </BotonBase>
  </div>
</template>
