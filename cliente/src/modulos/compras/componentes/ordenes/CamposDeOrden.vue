<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { conElPedido, renglonNuevo, type FormularioDeOrden } from '../../composables/ordenes/edicion-de-orden';
import { sumaEscrita } from '../../composables/ordenes/revision-de-orden';
import type { OpcionesDeOrden, PedidoAnterior } from '../../servicios/ordenes.api';
import LoPedidoAntes from './LoPedidoAntes.vue';
import MasDatosDeOrden from './MasDatosDeOrden.vue';
import RenglonDeLaOrden from './RenglonDeLaOrden.vue';

const props = defineProps<{
  opciones: OpcionesDeOrden;
  anteriores: PedidoAnterior[];
  errores: Record<string, string>;
}>();
const orden = defineModel<FormularioDeOrden>({ required: true });

const proveedores = computed(() => props.opciones.proveedores.map((p) => ({ valor: p.id, texto: p.nombre })));
const localidades = computed(() => props.opciones.localidades.map((l) => ({ valor: l.id, texto: l.nombre })));
const suma = computed(() => sumaEscrita(orden.value.lineas));
</script>

<template>
  <div class="flex flex-col gap-4">
    <CampoSelector
      v-model="orden.proveedorId"
      etiqueta="¿A quién le pide?"
      requerido
      :opciones="proveedores"
      :error="errores.proveedorId"
    />
    <LoPedidoAntes :pedidos="anteriores" @agregar="orden.lineas = conElPedido(orden, $event)" />
    <RenglonDeLaOrden
      v-for="(renglon, i) in orden.lineas"
      :key="renglon.clave"
      v-model="orden.lineas[i]!"
      :opciones="opciones"
      :indice="i"
      :moneda="orden.moneda"
      :errores="errores"
      :se-puede-quitar="orden.lineas.length > 1"
      @quitar="orden.lineas.splice(i, 1)"
    />
    <BotonBase variante="secundario" :icono="Plus" @click="orden.lineas.push(renglonNuevo())">
      Agregar otra cosa
    </BotonBase>
    <p v-if="suma !== null" class="text-right text-base font-semibold" aria-live="polite">
      Suma de lo escrito: {{ formatearMonto(suma, orden.moneda) }}
    </p>
    <CampoSelector
      v-if="opciones.localidadObligatoria"
      v-model="orden.localidadId"
      etiqueta="Para qué localidad es"
      requerido
      :opciones="localidades"
      :error="errores.localidadId"
    />
    <CampoTexto
      v-model="orden.fechaEsperada"
      etiqueta="Para cuándo lo necesita"
      tipo="date"
      :error="errores.fechaEsperada"
    />
    <MasDatosDeOrden v-model="orden" :opciones="opciones" :errores="errores" />
  </div>
</template>
