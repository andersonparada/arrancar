<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { hayFiltros, type FiltrosDeDescartadas } from '../../composables/bandeja/filtros-de-descartadas';

/** Fecha de emisión de la factura y proveedor. */
defineProps<{ proveedores: { valor: string; texto: string }[]; errorDeFechas?: string | undefined }>();
const filtros = defineModel<FiltrosDeDescartadas>({ required: true });
const emit = defineEmits<{ quitar: [] }>();
</script>

<template>
  <form class="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search" @submit.prevent>
    <CampoTexto v-model="filtros.desde" etiqueta="Emitidas desde" tipo="date" />
    <CampoTexto v-model="filtros.hasta" etiqueta="Emitidas hasta" tipo="date" :error="errorDeFechas" />
    <CampoSelector v-model="filtros.proveedorId" etiqueta="Proveedor" :opciones="proveedores" />
    <div v-if="hayFiltros(filtros)" class="self-end">
      <BotonBase variante="fantasma" @click="emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </form>
</template>
