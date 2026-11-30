<script setup lang="ts">
import MarcoDeEstado from '../componentes/MarcoDeEstado.vue';
import VistaDelLibroDeInventarios from '../componentes/VistaDelLibroDeInventarios.vue';
import { DEFINICIONES_DE_ESTADOS } from '../composables/estados-de-pantalla';
import { usarEstado } from '../composables/usar-estado';
import { apiEstados } from '../servicios/estados.api';

const { filtros, estado, marco, consultar, imprimir } = usarEstado(DEFINICIONES_DE_ESTADOS.inventarios, (f) =>
  apiEstados.libroDeInventarios(f.ejercicio),
);
</script>

<template>
  <MarcoDeEstado v-model="filtros" v-bind="marco" @imprimir="imprimir" @reintentar="consultar">
    <VistaDelLibroDeInventarios v-if="estado" :estado="estado" />
  </MarcoDeEstado>
</template>
