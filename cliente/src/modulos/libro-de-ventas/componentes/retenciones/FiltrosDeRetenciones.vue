<script setup lang="ts">
import { computed } from 'vue';
import { FilterX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { opcionesDeCliente, opcionesDePeriodo } from '../../composables/documentos/filtros-de-documentos';
import {
  cantidadDeFiltrosDeRetenciones,
  type FiltrosDeRetenciones,
} from '../../composables/retenciones/datos-de-retenciones';
import type { ClienteParaVentas } from '../../servicios/documentos.api';
import {
  FILTROS_DE_RETENCIONES as textos,
  OPCIONES_DE_CONSTANCIA,
  OPCIONES_DE_ESTADO_DE_RETENCION,
} from '../../textos-de-retenciones';

const props = defineProps<{ clientes: ClienteParaVentas[] }>();
const filtros = defineModel<FiltrosDeRetenciones>({ required: true });
defineEmits<{ quitar: [] }>();

const periodos = computed(() => opcionesDePeriodo(new Date(), filtros.value.periodo));
const opcionesDeClientes = computed(() => opcionesDeCliente(props.clientes));
const constancias = OPCIONES_DE_CONSTANCIA.map((opcion) => ({ ...opcion }));
const estados = OPCIONES_DE_ESTADO_DE_RETENCION.map((opcion) => ({ ...opcion }));
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <CampoSelector v-model="filtros.clienteId" :etiqueta="textos.cliente" :opciones="opcionesDeClientes" />
      <CampoSelector v-model="filtros.periodo" :etiqueta="textos.periodo" :opciones="periodos" />
      <CampoSelector v-model="filtros.constancia" :etiqueta="textos.constancia" :opciones="constancias" />
      <CampoSelector v-model="filtros.estado" :etiqueta="textos.estado" :opciones="estados" />
    </div>
    <div v-if="cantidadDeFiltrosDeRetenciones(filtros) > 0" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="FilterX" @click="$emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </TarjetaBase>
</template>
