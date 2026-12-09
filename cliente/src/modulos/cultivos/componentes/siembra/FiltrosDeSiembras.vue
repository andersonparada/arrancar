<script setup lang="ts">
import { X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/** Los filtros de las listas de plantaciones y ciclos: la localidad y el estado. */
defineProps<{
  localidades: OpcionDeRegistro[];
  estados: OpcionDeRegistro[];
  hayFiltros: boolean;
  etiqueta: string;
}>();
const emit = defineEmits<{ limpiar: [] }>();
const localidadId = defineModel<string | null>('localidadId', { required: true });
const estado = defineModel<string | null>('estado', { required: true });
</script>

<template>
  <div class="mb-4 space-y-3" role="search" :aria-label="etiqueta">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector v-model="localidadId" etiqueta="Localidad" :opciones="localidades" />
      <CampoSelector v-model="estado" etiqueta="Estado" :opciones="estados" />
    </div>
    <BotonBase v-if="hayFiltros" variante="fantasma" pequeno :icono="X" @click="emit('limpiar')">
      Quitar filtros
    </BotonBase>
  </div>
</template>
