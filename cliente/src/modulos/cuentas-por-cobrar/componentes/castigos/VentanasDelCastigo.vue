<script setup lang="ts">
import { resumenDeAnularCastigo, resumenDeAnularRecuperacion } from '../../composables/castigos/fichas-de-castigo';
import type { FichaDeCastigo } from '../../composables/castigos/usar-ficha-de-castigo';
import type { Castigo } from '../../servicios/tipos-de-castigos';
import { VENTANAS_DE_CASTIGOS as TEXTOS } from '../../textos-de-castigos';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';
import VentanaDeRecuperacion from './VentanaDeRecuperacion.vue';

/** Las ventanas de la ficha de un castigo: recuperar y anular con motivo. */
const props = defineProps<{ pantalla: FichaDeCastigo; castigo: Castigo }>();
const { recuperar, anular, anularRecuperacion } = props.pantalla;
</script>

<template>
  <VentanaDeRecuperacion :recuperar="recuperar" :castigo="castigo" />
  <VentanaDeMotivo
    v-model="anular.edicion.value"
    :abierta="anular.abierta.value"
    :titulo="TEXTOS.anular"
    :resumen="resumenDeAnularCastigo(castigo)"
    :texto-del-boton="TEXTOS.anular"
    :enviando="anular.enviando.value"
    :errores="anular.errores.value"
    @cerrar="anular.cerrar"
    @guardar="anular.guardar"
  />
  <VentanaDeMotivo
    v-model="anularRecuperacion.edicion.value"
    :abierta="anularRecuperacion.abierta.value"
    :titulo="TEXTOS.anularRecuperacion"
    :resumen="
      anularRecuperacion.elegida.value ? resumenDeAnularRecuperacion(castigo, anularRecuperacion.elegida.value) : ''
    "
    :texto-del-boton="TEXTOS.anularRecuperacion"
    :enviando="anularRecuperacion.enviando.value"
    :errores="anularRecuperacion.errores.value"
    @cerrar="anularRecuperacion.cerrar"
    @guardar="anularRecuperacion.guardar"
  />
</template>
