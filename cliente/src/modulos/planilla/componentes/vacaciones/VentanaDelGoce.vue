<script setup lang="ts">
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { usarGoceDeVacaciones } from '../../composables/vacaciones/usar-goce-de-vacaciones';
import VentanaDeVacaciones from './VentanaDeVacaciones.vue';

/** La ventana de vacaciones ya enlazada con quien la maneja. */
const props = defineProps<{
  ventana: ReturnType<typeof usarGoceDeVacaciones>;
  nombre?: string;
  personas?: OpcionDeRegistro[];
}>();
const { edicion, goce, registrado, calculando, fallo, errores, erroresDeLaCuenta } = props.ventana;
const { enviando, constancia, puedePagar, sinPropuesta } = props.ventana;
</script>

<template>
  <VentanaDeVacaciones
    v-model="edicion"
    :nombre="nombre"
    :personas="personas"
    :goce="goce"
    :registrado="registrado"
    :calculando="calculando"
    :fallo="fallo"
    :errores="{ ...erroresDeLaCuenta, ...errores }"
    :enviando="enviando"
    :imprimiendo="constancia.imprimiendo.value"
    :puede-pagar="puedePagar"
    :sin-propuesta="sinPropuesta"
    @cerrar="ventana.cerrar"
    @guardar="ventana.guardar"
    @constancia="constancia.imprimir"
  />
</template>
