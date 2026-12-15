<script setup lang="ts">
import { reactive } from 'vue';
import { usarLecheDelAnimal } from '../../composables/leche/usar-leche-del-animal';
import LecheDelAnimal from './LecheDelAnimal.vue';
import VentanaDeControl from './VentanaDeControl.vue';

/** La pestaña Leche de la ficha de la hembra con su ventana de control lechero. */
const props = defineProps<{ animalId: string }>();
const l = usarLecheDelAnimal(props.animalId);
const ventana = reactive(l.ventana);
</script>

<template>
  <LecheDelAnimal
    :controles="l.controles.value"
    :retiro-hasta="l.retiroHasta.value"
    :control-encendido="l.controlPorVacaEncendido.value"
    @registrar="ventana.abrir()"
    @corregir="ventana.abrir"
    @eliminar="l.eliminar"
  />
  <VentanaDeControl
    v-model="ventana.edicion"
    :errores="ventana.errores"
    :enviando="ventana.enviando"
    :retiro-hasta="l.retiroHasta.value"
    :mensaje-de-retiro="ventana.mensajeDeRetiro"
    @cerrar="ventana.edicion.abierta = false"
    @guardar="ventana.guardar"
  />
</template>
