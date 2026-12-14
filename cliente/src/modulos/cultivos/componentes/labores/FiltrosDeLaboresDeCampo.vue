<script setup lang="ts">
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { FiltrosDeLabores } from '../../servicios/labores.api';

/** Los filtros de las labores: ciclo (si no es la de un ciclo), localidad y fechas. */
defineProps<{
  ciclos: OpcionDeRegistro[] | null;
  localidades: OpcionDeRegistro[];
  hayFiltros: boolean;
  /** Qué se filtra, para el lector de pantalla. */
  etiqueta?: string;
}>();
const emit = defineEmits<{ limpiar: [] }>();
const filtros = defineModel<FiltrosDeLabores>({ required: true });
</script>

<template>
  <div class="mb-4 space-y-3" role="search" :aria-label="etiqueta ?? 'Filtrar labores'">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CampoSelector v-if="ciclos" v-model="filtros.cicloId" etiqueta="Ciclo" :opciones="ciclos" />
      <CampoSelector v-model="filtros.localidadId" etiqueta="Localidad" :opciones="localidades" />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
    </div>
    <BotonBase v-if="hayFiltros" variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">
      Quitar filtros
    </BotonBase>
  </div>
</template>
