<script setup lang="ts">
import type { PagosDeLaFicha } from '../../composables/pagos/usar-pagos-de-la-ficha';
import SeccionDeFicha from '../documentos/SeccionDeFicha.vue';
import SeccionDePago from './SeccionDePago.vue';
import VentanaDePago from './VentanaDePago.vue';

/** El pago en la ficha, con su ventana; no aparece en los documentos que no llevan pago. */
const props = defineProps<{ pago: PagosDeLaFicha; anulado: boolean }>();
const { pagos, ventana, datos, opciones, errores, pendientes, enviando, abrir, guardar } = props.pago;
</script>

<template>
  <SeccionDeFicha v-if="pagos" titulo="Pago">
    <SeccionDePago :pagos="pagos" :anulado="anulado" @abrir="abrir" />
    <VentanaDePago
      v-model="ventana"
      :pagos="pagos"
      :factura="datos"
      :opciones="opciones"
      :errores="errores"
      :pendientes="pendientes"
      :enviando="enviando"
      @cerrar="ventana.abierta = false"
      @guardar="guardar"
    />
  </SeccionDeFicha>
</template>
