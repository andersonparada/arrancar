<script setup lang="ts">
import { computed } from 'vue';
import AvisoDeVentasDelCliente from '@/modulos/core/componentes/ventas-anotadas/AvisoDeVentasDelCliente.vue';
import VentanaDeVentaAnotada from '@/modulos/core/componentes/ventas-anotadas/VentanaDeVentaAnotada.vue';
import type { LigaDeLaVenta } from '../../composables/venta-con-factura/usar-liga-de-la-venta';
import { ventasDe } from '../../composables/venta-con-factura/factura-ligada';
import VentasElegidasDeLaFactura from './VentasElegidasDeLaFactura.vue';

/**
 * El aviso de las ventas sin factura del cliente (o las que ya eligió) y la pregunta de si la factura es de una de
 * ellas.
 */
const props = defineProps<{ liga: LigaDeLaVenta }>();
const { ventasDelCliente, falta, elegidas } = props.liga;
const { buscando, error } = props.liga.pregunta;
const marcadas = computed(() => (elegidas.value ? ventasDe(elegidas.value) : []));
</script>

<template>
  <div>
    <VentasElegidasDeLaFactura
      v-if="marcadas.length"
      :ventas="marcadas"
      :cargando="buscando"
      :error="error"
      @cambiar="liga.elegir"
      @quitar="liga.quitar"
    />
    <AvisoDeVentasDelCliente
      v-else
      :cuantas="ventasDelCliente"
      :falta="falta"
      :cargando="buscando"
      :error="error"
      @elegir="liga.elegir"
    />
    <VentanaDeVentaAnotada :pregunta="liga.pregunta" />
  </div>
</template>
