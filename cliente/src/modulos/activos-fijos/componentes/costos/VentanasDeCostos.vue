<script setup lang="ts">
import type { UsoDeCostos } from '../../composables/costos/usar-costos-de-activo';
import type { AnulacionDeCosto } from '../../composables/costos/usar-anulacion-de-costo';
import VentanaDeMotivo from '../comunes/VentanaDeMotivo.vue';
import VentanaDeCosto from './VentanaDeCosto.vue';

/** Las ventanas de la pestaña Costos: registrar un costo y anular uno con su motivo. */
const props = defineProps<{ costos: UsoDeCostos; anulacion: AnulacionDeCosto; esEdificio: boolean }>();
const { costos, anulacion } = props;
</script>

<template>
  <VentanaDeCosto
    v-model="costos.edicion.value"
    :abierta="costos.ventanaAbierta.value"
    :errores="costos.errores.value"
    :enviando="costos.enviando.value"
    :es-edificio="esEdificio"
    @cerrar="costos.ventanaAbierta.value = false"
    @guardar="costos.registrar"
  />
  <VentanaDeMotivo
    v-model:motivo="anulacion.motivo.value"
    :abierta="anulacion.costo.value !== null"
    titulo="Anular costo"
    :texto="anulacion.texto.value"
    accion="Anular costo"
    :errores="costos.errores.value"
    :enviando="costos.enviando.value"
    @cerrar="anulacion.cerrar"
    @confirmar="anulacion.confirmar"
  />
</template>
