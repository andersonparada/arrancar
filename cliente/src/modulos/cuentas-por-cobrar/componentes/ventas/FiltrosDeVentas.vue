<script setup lang="ts">
import { FilterX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  hayFiltrosDeVentas,
  LARGO_DE_LA_BUSQUEDA,
  OPCIONES_DE_ESTADO_DE_VENTA,
  type FiltrosDeVentas,
} from '../../composables/ventas/lista-de-ventas';

/** Los filtros de la lista de ventas: número, cliente, estado y fechas. */
const filtros = defineModel<FiltrosDeVentas>({ required: true });
defineEmits<{ quitar: [] }>();
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <CampoTexto v-model="filtros.numero" etiqueta="Número" :longitud-maxima="LARGO_DE_LA_BUSQUEDA" />
      <CampoTexto v-model="filtros.cliente" etiqueta="Cliente" :longitud-maxima="LARGO_DE_LA_BUSQUEDA" />
      <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO_DE_VENTA" />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
    </div>
    <div v-if="hayFiltrosDeVentas(filtros)" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="FilterX" @click="$emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </TarjetaBase>
</template>
