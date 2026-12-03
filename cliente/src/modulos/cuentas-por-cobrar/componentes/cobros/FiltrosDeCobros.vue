<script setup lang="ts">
import { FilterX } from 'lucide-vue-next';
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  cantidadDeFiltrosDeCobros,
  OPCIONES_DE_ESTADO_EN_LISTA,
  OPCIONES_DE_FORMA_EN_LISTA,
  OPCIONES_DE_MEDIO_EN_LISTA,
  type FiltrosDeCobros,
} from '../../composables/cobros/lista-de-cobros';
import type { ClienteParaCobrar } from '../../servicios/tipos-de-cobros';

/** Los filtros de la lista de cobros: cliente, forma, medio, estado y fechas. */
const props = defineProps<{ clientes: ClienteParaCobrar[] }>();
const filtros = defineModel<FiltrosDeCobros>({ required: true });
defineEmits<{ quitar: [] }>();
const opcionesDeClientes = computed(() => [
  { valor: '', texto: 'Todos los clientes' },
  ...props.clientes
    .map(({ id, nombre }) => ({ valor: id, texto: nombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' })),
]);
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <CampoSelector v-model="filtros.clienteId" etiqueta="Cliente" :opciones="opcionesDeClientes" />
      <CampoSelector v-model="filtros.forma" etiqueta="Forma" :opciones="OPCIONES_DE_FORMA_EN_LISTA" />
      <CampoSelector v-model="filtros.medio" etiqueta="Medio" :opciones="OPCIONES_DE_MEDIO_EN_LISTA" />
      <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO_EN_LISTA" />
      <CampoTexto v-model="filtros.desde" etiqueta="Desde" tipo="date" />
      <CampoTexto v-model="filtros.hasta" etiqueta="Hasta" tipo="date" />
    </div>
    <div v-if="cantidadDeFiltrosDeCobros(filtros) > 0" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="FilterX" @click="$emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </TarjetaBase>
</template>
