<script setup lang="ts">
import type { usarFichaDeOrden } from '../../composables/orden/usar-ficha-de-orden';
import VentanaDeCierreDeDescuento from '../descuentos/VentanaDeCierreDeDescuento.vue';
import VentanaDeAutorizacion from '../embargos/VentanaDeAutorizacion.vue';
import VentanaDeCorreccionDeOrden from '../embargos/VentanaDeCorreccionDeOrden.vue';
import VentanaDeResoluciones from '../embargos/VentanaDeResoluciones.vue';
import VentanaDeInforme from './VentanaDeInforme.vue';
import VentanaDeMotivo from './VentanaDeMotivo.vue';

/** Las ventanas que se abren desde la ficha de una orden. */
const props = defineProps<{ ficha: ReturnType<typeof usarFichaDeOrden> }>();
const { cierre, resoluciones, correccion, decision, informes, motivo, permisos, tratamientos } = props.ficha;
</script>

<template>
  <VentanaDeCierreDeDescuento
    v-model="cierre.edicion.value"
    :errores="cierre.errores.value"
    :enviando="cierre.enviando.value"
    :tratamientos="tratamientos"
    :opciones-de-personas="[]"
    :puede-entregar="false"
    :puede-registrar-resolucion="permisos.editar"
    @cerrar="cierre.cerrar"
    @guardar="cierre.guardar"
    @resoluciones="cierre.edicion.value.descuento && resoluciones.abrir(cierre.edicion.value.descuento)"
  />
  <VentanaDeResoluciones
    :pantalla="resoluciones"
    :puede-registrar="permisos.editar"
    :puede-devolver="permisos.solicitarDevolucion"
    :encima="cierre.edicion.value.abierta"
  />
  <VentanaDeCorreccionDeOrden :pantalla="correccion" />
  <VentanaDeAutorizacion :pantalla="decision" />
  <VentanaDeInforme :pantalla="informes.nuevo" />
  <VentanaDeMotivo :pantalla="motivo" />
</template>
