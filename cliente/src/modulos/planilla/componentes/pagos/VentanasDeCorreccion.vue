<script setup lang="ts">
import type { usarCorreccionDePago } from '../../composables/pagos/usar-correccion-de-pago';
import VentanaDeCorreccionDePago from './VentanaDeCorreccionDePago.vue';
import VentanaDePreguntaAlAnular from './VentanaDePreguntaAlAnular.vue';

/** La pregunta «¿El dinero sí se entregó?» y la ventana «Corregir el pago». */
const props = defineProps<{ correccion: ReturnType<typeof usarCorreccionDePago> }>();
const { pregunta, respuesta, puede, ventana, responder, cerrarPregunta } = props.correccion;
const { edicion, errores, enviando, cerrar, guardar } = ventana;
</script>

<template>
  <VentanaDePreguntaAlAnular
    :abierta="pregunta"
    :respuesta="respuesta"
    :puede-corregir="puede"
    @responder="responder"
    @cerrar="cerrarPregunta"
  />
  <VentanaDeCorreccionDePago
    v-model="edicion"
    :errores="errores"
    :enviando="enviando"
    @cerrar="cerrar"
    @guardar="guardar"
  />
</template>
