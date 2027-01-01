<script setup lang="ts">
import { computed } from 'vue';
import { FilterX } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  alPedirSinFactura,
  cantidadDeFiltros,
  opcionesDeDestino,
  opcionesDePeriodo,
  opcionesDeProveedor,
  opcionesDeSituacionDePago,
  OPCIONES_DE_ESTADO,
  opcionesDeTipo,
  type FiltrosDeDocumentos,
} from '../../composables/documentos/filtros-de-documentos';
import type { ProveedorParaFiltro } from '../../servicios/documentos.api';
import { VARIABLE_DE_COMPRAS_PAGADAS } from '../../textos-de-compras-pagadas';

const props = defineProps<{ proveedores: ProveedorParaFiltro[] }>();
const filtros = defineModel<FiltrosDeDocumentos>({ required: true });
defineEmits<{ quitar: [] }>();

const periodos = computed(() => opcionesDePeriodo(new Date(), filtros.value.periodo));
const opcionesDeProveedores = computed(() => opcionesDeProveedor(props.proveedores));
const sesion = usarSesion();
const conComprasPagadas = sesion.config(VARIABLE_DE_COMPRAS_PAGADAS, false);
const destinos = opcionesDeDestino(sesion.moduloActivo, conComprasPagadas);
const situaciones = opcionesDeSituacionDePago();
const tipos = opcionesDeTipo();
</script>

<template>
  <TarjetaBase class="mb-4">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <CampoSelector v-model="filtros.periodo" etiqueta="Período" :opciones="periodos" />
      <CampoSelector v-model="filtros.proveedorId" etiqueta="Proveedor" :opciones="opcionesDeProveedores" />
      <CampoSelector v-model="filtros.estado" etiqueta="Estado" :opciones="OPCIONES_DE_ESTADO" />
      <CampoSelector v-if="destinos.length > 1" v-model="filtros.destino" etiqueta="Destino" :opciones="destinos" />
      <CampoSelector v-model="filtros.tipo" etiqueta="Tipo" :opciones="tipos" />
      <CampoSelector
        v-if="conComprasPagadas"
        v-model="filtros.situacionDePago"
        etiqueta="Pago"
        :opciones="situaciones"
      />
    </div>
    <CampoInterruptor
      :model-value="filtros.sinFactura"
      class="mt-3 sm:max-w-md"
      etiqueta="Recibos sin factura"
      descripcion="Lo que se compró con recibo y todavía se espera la factura."
      @update:model-value="(valor) => Object.assign(filtros, alPedirSinFactura(filtros, !!valor))"
    />
    <div v-if="cantidadDeFiltros(filtros) > 0" class="mt-3 flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="FilterX" @click="$emit('quitar')">Quitar filtros</BotonBase>
    </div>
  </TarjetaBase>
</template>
