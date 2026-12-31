<script setup lang="ts">
import { computed } from 'vue';
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { conElProducto, OTRA_COSA, paraBodega, type RenglonDeOrden } from '../../composables/ordenes/edicion-de-orden';
import type { OpcionesDeOrden } from '../../servicios/ordenes.api';
import MasDelRenglon from './MasDelRenglon.vue';

const props = defineProps<{
  opciones: OpcionesDeOrden;
  indice: number;
  moneda: string;
  errores: Record<string, string>;
  sePuedeQuitar?: boolean;
}>();
const emit = defineEmits<{ quitar: [] }>();
const renglon = defineModel<RenglonDeOrden>({ required: true });

const error = (campo: string) => props.errores[`lineas.${props.indice}.${campo}`];
const producto = computed(() => props.opciones.productos.find((p) => p.id === renglon.value.articuloId));
const productos = computed(() => [
  ...props.opciones.productos.map((p) => ({ valor: p.id, texto: p.nombre })),
  { valor: OTRA_COSA, texto: 'Otra cosa (escribirla)' },
]);
const deBodega = computed(() => paraBodega(props.opciones.conceptos));
/** Con un producto de bodega y una sola posibilidad no hay nada que preguntar. */
const preguntarParaQue = computed(() => !producto.value || deBodega.value.length !== 1);
const conceptos = computed(() => {
  const lista = producto.value && deBodega.value.length ? deBodega.value : props.opciones.conceptos;
  return lista.map((c) => ({ valor: c.id, texto: c.nombre }));
});
const unidades = computed(() => (producto.value?.unidades ?? []).map((u) => ({ valor: u.id, texto: u.nombre })));
const antes = computed(() =>
  renglon.value.precioAnterior
    ? `La última vez: ${formatearMonto(renglon.value.precioAnterior, props.moneda)}`
    : 'Déjelo vacío si no lo han acordado.',
);

function elegirProducto(id: string): void {
  const elegido = props.opciones.productos.find((p) => p.id === id);
  renglon.value = conElProducto(renglon.value, elegido, props.opciones.conceptos);
}
</script>

<template>
  <TarjetaBase>
    <fieldset class="flex flex-col gap-3">
      <legend class="sr-only">Cosa {{ indice + 1 }}</legend>
      <CampoSelector
        v-if="opciones.productos.length"
        :model-value="renglon.articuloId"
        etiqueta="¿Qué pide?"
        :opciones="productos"
        @update:model-value="elegirProducto(String($event ?? ''))"
      />
      <CampoTexto
        v-if="!renglon.articuloId"
        v-model="renglon.descripcion"
        :etiqueta="opciones.productos.length ? 'Escriba qué es' : '¿Qué pide?'"
        requerido
        :longitud-maxima="300"
        :error="error('descripcion')"
      />
      <CampoSelector
        v-if="preguntarParaQue"
        v-model="renglon.conceptoId"
        etiqueta="¿Para qué es?"
        requerido
        :opciones="conceptos"
        :error="error('conceptoId')"
      />
      <div class="grid grid-cols-2 gap-3">
        <CampoTexto
          v-model="renglon.cantidad"
          etiqueta="Cuánto"
          requerido
          modo-de-entrada="decimal"
          :error="error('cantidad')"
        />
        <CampoSelector
          v-if="producto"
          v-model="renglon.unidadId"
          etiqueta="Unidad"
          :opciones="unidades"
          :error="error('unidadId')"
        />
        <CampoTexto
          v-model="renglon.precioUnitario"
          :class="producto ? 'col-span-2' : ''"
          etiqueta="Precio de cada uno"
          modo-de-entrada="decimal"
          :ayuda="antes"
          :error="error('precioUnitario')"
        />
      </div>
      <MasDelRenglon v-model="renglon" :opciones="opciones" :indice="indice" :errores="errores" />
      <BotonBase
        v-if="sePuedeQuitar"
        variante="fantasma"
        pequeno
        class="self-end"
        :icono="Trash2"
        :aria-label="`Quitar la cosa ${indice + 1}`"
        @click="emit('quitar')"
      >
        Quitar
      </BotonBase>
    </fieldset>
  </TarjetaBase>
</template>
