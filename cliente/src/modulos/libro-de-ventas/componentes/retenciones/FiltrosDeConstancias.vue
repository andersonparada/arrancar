<script setup lang="ts">
import { computed } from 'vue';
import { FilterX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { opcionesDeCliente } from '../../composables/documentos/filtros-de-documentos';
import {
  cantidadDeFiltrosDeConstancias,
  type FiltrosDeConstancias,
} from '../../composables/retenciones/datos-de-constancias';
import type { ClienteParaVentas } from '../../servicios/documentos.api';
import {
  FILTROS_DE_RETENCIONES as textos,
  OPCIONES_DE_ESTADO_DE_RETENCION,
  OPCIONES_DE_IMPUESTO,
} from '../../textos-de-retenciones';

const props = defineProps<{ clientes: ClienteParaVentas[] }>();
const filtros = defineModel<FiltrosDeConstancias>({ required: true });
defineEmits<{ quitar: [] }>();

const opcionesDeClientes = computed(() => opcionesDeCliente(props.clientes));
const impuestos = OPCIONES_DE_IMPUESTO.map((opcion) => ({ ...opcion }));
const estados = OPCIONES_DE_ESTADO_DE_RETENCION.map((opcion) => ({ ...opcion }));
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <CampoSelector v-model="filtros.clienteId" :etiqueta="textos.cliente" :opciones="opcionesDeClientes" />
      <CampoSelector v-model="filtros.impuesto" :etiqueta="textos.impuesto" :opciones="impuestos" />
      <CampoSelector v-model="filtros.estado" :etiqueta="textos.estado" :opciones="estados" />
    </div>
    <div v-if="cantidadDeFiltrosDeConstancias(filtros) > 0" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="FilterX" @click="$emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </TarjetaBase>
</template>
