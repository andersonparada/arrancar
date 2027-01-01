<script setup lang="ts">
import AvisoDeVentasDelCliente from '@/modulos/core/componentes/ventas-anotadas/AvisoDeVentasDelCliente.vue';
import VentanaDeVentaAnotada from '@/modulos/core/componentes/ventas-anotadas/VentanaDeVentaAnotada.vue';
import type { LigaDeLaVenta } from '../../composables/venta-con-factura/usar-liga-de-la-venta';

/** El aviso de las ventas sin factura del cliente y la pregunta de si la factura es de una de ellas. */
const props = defineProps<{ liga: LigaDeLaVenta }>();
const { ventasDelCliente, falta } = props.liga;
const { buscando, error } = props.liga.pregunta;
</script>

<template>
  <div>
    <AvisoDeVentasDelCliente
      :cuantas="ventasDelCliente"
      :falta="falta"
      :cargando="buscando"
      :error="error"
      @elegir="liga.elegir"
    />
    <VentanaDeVentaAnotada :pregunta="liga.pregunta" />
  </div>
</template>
