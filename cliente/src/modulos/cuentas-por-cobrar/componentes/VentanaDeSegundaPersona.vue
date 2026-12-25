<script setup lang="ts">
import type { Autorizacion } from '../composables/usar-autorizacion';
import VentanaDeAutorizacionDeCaja from './VentanaDeAutorizacionDeCaja.vue';

/** La ventana de `usarSegundaPersona`, ya conectada a su estado. */
const props = defineProps<{ autorizacion: Autorizacion }>();
// La ventana llena la referencia del composable.
const { edicion } = props.autorizacion;
</script>

<template>
  <VentanaDeAutorizacionDeCaja
    v-model="edicion"
    :abierta="autorizacion.abierta.value"
    :resumen="autorizacion.operacion.value?.resumen ?? ''"
    :detalle="autorizacion.operacion.value?.detalle"
    :propia="!!autorizacion.operacion.value?.propia"
    :puede-ser-usted="!!autorizacion.operacion.value?.puedeSerUsted"
    :mensaje="autorizacion.mensaje.value"
    :enviando="autorizacion.enviando.value"
    @cerrar="autorizacion.cancelar"
    @autorizar="autorizacion.autorizar"
  />
</template>
