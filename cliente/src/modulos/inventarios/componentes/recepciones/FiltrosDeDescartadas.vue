<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { hayFiltros, type FiltrosDeDescartadas } from '../../composables/recepciones/filtros-de-descartadas';

defineProps<{ proveedores: { valor: string; texto: string }[]; errorDeFechas?: string }>();
const filtros = defineModel<FiltrosDeDescartadas>({ required: true });
const emit = defineEmits<{ quitar: [] }>();
</script>

<template>
  <div class="mb-4 grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" aria-label="Filtros">
    <CampoTexto v-model="filtros.desde" etiqueta="Emitidas desde" tipo="date" />
    <CampoTexto v-model="filtros.hasta" etiqueta="Emitidas hasta" tipo="date" :error="errorDeFechas" />
    <CampoSelector v-model="filtros.proveedorId" etiqueta="Proveedor" :opciones="proveedores" />
    <BotonBase v-if="hayFiltros(filtros)" variante="fantasma" class="self-end" @click="emit('quitar')">
      Quitar filtros
    </BotonBase>
  </div>
</template>
