<script setup lang="ts">
import { resumenDeAnulacion } from '../../composables/saldos/usar-anulacion-de-cobro';
import { resumenDeAnularAjuste } from '../../composables/saldos/usar-anular-ajuste';
import { resumenDeQuitarDelCobro } from '../../composables/saldos/usar-quitar-de-cobro';
import type { AccionesDelCobro } from '../../composables/saldos/usar-acciones-del-cobro';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import VentanaDeAutorizacionDeCaja from '../VentanaDeAutorizacionDeCaja.vue';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';

/** Las ventanas de la ficha de un cobro: cada una dice qué va a pasar antes de pedir el motivo. */
const props = defineProps<{ acciones: AccionesDelCobro; cobro: CobroConDetalle }>();
const { anulacion, quitar, ajuste } = props.acciones;
const segunda = anulacion.segunda.ventana;
</script>

<template>
  <VentanaDeMotivo
    v-model="anulacion.edicion.value"
    :abierta="anulacion.abierta.value"
    titulo="Anular el cobro"
    :resumen="resumenDeAnulacion(cobro)"
    texto-del-boton="Anular el cobro"
    :enviando="anulacion.enviando.value"
    :errores="anulacion.errores.value"
    @cerrar="anulacion.cerrar"
    @guardar="anulacion.guardar"
  />
  <VentanaDeMotivo
    v-model="quitar.edicion.value"
    :abierta="quitar.abierta.value"
    titulo="Quitar la aplicación"
    :resumen="quitar.elegida.value ? resumenDeQuitarDelCobro(quitar.elegida.value) : ''"
    texto-del-boton="Quitar la aplicación"
    :enviando="quitar.enviando.value"
    :errores="quitar.errores.value"
    @cerrar="quitar.cerrar"
    @guardar="quitar.guardar"
  />
  <VentanaDeMotivo
    v-model="ajuste.edicion.value"
    :abierta="ajuste.abierta.value"
    titulo="Anular la diferencia"
    :resumen="ajuste.elegido.value ? resumenDeAnularAjuste(ajuste.elegido.value) : ''"
    texto-del-boton="Anular la diferencia"
    :enviando="ajuste.enviando.value"
    :errores="ajuste.errores.value"
    @cerrar="ajuste.cerrar"
    @guardar="ajuste.guardar"
  />
  <VentanaDeAutorizacionDeCaja
    v-model="segunda.edicion.value"
    :abierta="segunda.abierta.value"
    :resumen="segunda.operacion.value?.resumen ?? ''"
    :mensaje="segunda.mensaje.value"
    :enviando="segunda.enviando.value"
    @cerrar="segunda.cancelar"
    @autorizar="segunda.autorizar"
  />
</template>
