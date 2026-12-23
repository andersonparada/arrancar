<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { lineasFacturables, lineasSinFactura } from '../../composables/ajustes/factura-del-faltante';
import type { usarFichaDeAjuste } from '../../composables/ajustes/usar-ficha-de-ajuste';
import type { Ajuste } from '../../servicios/ajustes.api';
import VentanaDeCorreccionDeSoporte from './VentanaDeCorreccionDeSoporte.vue';
import VentanaDeFactura from './VentanaDeFactura.vue';
import VentanaDeSoporteEnEspera from './VentanaDeSoporteEnEspera.vue';
import VentanaDeSoportePosterior from './VentanaDeSoportePosterior.vue';
import VentanaSinFactura from './VentanaSinFactura.vue';

/** Las ventanas del soporte y la factura de los faltantes de la ficha. */
const props = defineProps<{ ajuste: Ajuste; ventanas: ReturnType<typeof usarFichaDeAjuste>['ventanas'] }>();
const { completar, correccion, espera, factura, sinFactura } = props.ventanas;
const edicionCompletar = completar.edicion;
const edicionCorreccion = correccion.edicion;
const edicionEnEspera = espera.edicion;
const edicionDeFactura = factura.edicion;
const edicionSinFactura = sinFactura.edicion;
const facturables = computed(() => lineasFacturables(props.ajuste));
const admitidas = computed(() => lineasSinFactura(props.ajuste));
const conLibroDeVentas = usarSesion().moduloActivo('libro-de-ventas');
</script>

<template>
  <VentanaDeSoportePosterior
    v-model="edicionCompletar"
    :enviando="completar.enviando.value"
    :errores="completar.errores.value"
    @cerrar="completar.cerrar"
    @guardar="completar.guardar()"
  />
  <VentanaDeCorreccionDeSoporte
    v-model="edicionCorreccion"
    :lineas="ajuste.lineas"
    :genera-debito-fiscal="ajuste.generaDebitoFiscal"
    :enviando="correccion.enviando.value"
    :errores="correccion.errores.value"
    @cerrar="correccion.cerrar"
    @guardar="correccion.guardar()"
  />
  <VentanaDeSoporteEnEspera
    v-model="edicionEnEspera"
    :genera-debito-fiscal="ajuste.generaDebitoFiscal"
    :enviando="espera.enviando.value"
    :errores="espera.errores.value"
    @cerrar="espera.cerrar"
    @guardar="espera.guardar()"
  />
  <VentanaDeFactura
    v-model="edicionDeFactura"
    :lineas="facturables"
    :con-libro-de-ventas="conLibroDeVentas"
    :enviando="factura.enviando.value"
    :errores="factura.errores.value"
    @cerrar="factura.cerrar"
    @guardar="factura.guardar()"
  />
  <VentanaSinFactura
    v-model="edicionSinFactura"
    :lineas="admitidas"
    :enviando="sinFactura.enviando.value"
    :errores="sinFactura.errores.value"
    @cerrar="sinFactura.cerrar"
    @guardar="sinFactura.guardar()"
  />
</template>
