<script setup lang="ts">
import { usarConfiguracionDeDescuentos } from '../../composables/descuentos/configuracion-de-descuentos';
import type { usarDescuentos } from '../../composables/descuentos/usar-descuentos';
import VentanaDeAbonos from './VentanaDeAbonos.vue';
import VentanaDeAnticipo from './VentanaDeAnticipo.vue';
import VentanaDeCondonaciones from './VentanaDeCondonaciones.vue';
import VentanaDeCierreDeDescuento from './VentanaDeCierreDeDescuento.vue';
import VentanaDeDescuento from './VentanaDeDescuento.vue';
import VentanaDePagoDeAnticipo from './VentanaDePagoDeAnticipo.vue';
import VentanaDeReintegros from './VentanaDeReintegros.vue';
import VentanaDeCorreccionDeOrden from '../embargos/VentanaDeCorreccionDeOrden.vue';
import VentanaDeResoluciones from '../embargos/VentanaDeResoluciones.vue';

/** Las ventanas de los descuentos: registrar o corregir, anticipo, pago del anticipo, cierre y abonos. */
const props = defineProps<{ pantalla: ReturnType<typeof usarDescuentos>; nombreFijo: string | null }>();
const {
  descuento,
  anticipo,
  pago,
  cierre,
  abonos,
  reintegros,
  condonaciones,
  resoluciones,
  correccionDeOrden,
  permisosDeAbonos,
  medios,
  personas,
  permisos,
} = props.pantalla;
const personaFija = props.nombreFijo !== null;
const configuracion = usarConfiguracionDeDescuentos();
</script>

<template>
  <VentanaDeDescuento
    v-model="descuento.edicion.value"
    :errores="descuento.errores.value"
    :enviando="descuento.enviando.value"
    :opciones-de-personas="personas.opciones.value"
    :puede-ver-embargos="permisos.verEmbargos"
    :persona-fija="personaFija"
    :puede-registrar-anticipo="permisos.pagarAnticipos"
    @cerrar="descuento.cerrar"
    @guardar="descuento.guardar"
    @anticipo="
      descuento.cerrar();
      anticipo.abrir();
    "
  />
  <VentanaDeAnticipo
    v-model="anticipo.edicion.value"
    :errores="anticipo.errores.value"
    :enviando="anticipo.enviando.value"
    :opciones-de-personas="personas.opciones.value"
    :cuentas="medios.opcionesDeCuentas.value"
    :chequeras="medios.opcionesDeChequeras.value"
    :bancos-activo="medios.bancosActivo"
    :persona-fija="personaFija"
    :nombre-de-la-persona="nombreFijo ?? ''"
    :con-vales="configuracion.valesDelPeriodo"
    @cerrar="anticipo.cerrar"
    @guardar="anticipo.guardar"
  />
  <VentanaDePagoDeAnticipo
    v-model="pago.edicion.value"
    :errores="pago.errores.value"
    :enviando="pago.enviando.value"
    :cuentas="medios.opcionesDeCuentas.value"
    :chequeras="medios.opcionesDeChequeras.value"
    :bancos-activo="medios.bancosActivo"
    @cerrar="pago.cerrar"
    @guardar="pago.guardar"
  />
  <VentanaDeCierreDeDescuento
    v-model="cierre.edicion.value"
    :errores="cierre.errores.value"
    :enviando="cierre.enviando.value"
    :tratamientos="cierre.tratamientos"
    :opciones-de-personas="personas.opciones.value"
    :puede-entregar="permisos.pagarAnticipos"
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
  <VentanaDeCorreccionDeOrden :pantalla="correccionDeOrden" />
  <VentanaDeAbonos
    :pantalla="abonos"
    :permisos="permisosDeAbonos"
    :cuentas="medios.opcionesDeCuentas.value"
    :puede-ver-cuentas="medios.puedeVerCuentas"
    :con-bancos="medios.bancosActivo"
  />
  <VentanaDeReintegros
    :pantalla="reintegros"
    :permisos="permisos"
    :cuentas="medios.opcionesDeCuentas.value"
    :chequeras="medios.opcionesDeChequeras.value"
  />
  <VentanaDeCondonaciones :pantalla="condonaciones" />
</template>
