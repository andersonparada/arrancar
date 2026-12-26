<script setup lang="ts">
import type { HistorialEnUso } from '../../composables/labores/usar-historial';
import type { VentanaDeFormaEnUso } from '../../composables/labores/usar-ventana-de-forma';
import type { VentanaDeLaborEnUso } from '../../composables/labores/usar-ventana-de-labor';
import type { VentanaDePrecioEnUso } from '../../composables/labores/usar-ventana-de-precio';
import VentanaDeForma from './VentanaDeForma.vue';
import VentanaDeHistorial from './VentanaDeHistorial.vue';
import VentanaDeLabor from './VentanaDeLabor.vue';
import VentanaDePrecio from './VentanaDePrecio.vue';

/**
 * Las ventanas de la ficha; cada una recibe el estado que arma su composable. Los campos cambian las propiedades del
 * objeto en edición, que nunca se reemplaza desde aquí.
 */
defineProps<{
  labor: VentanaDeLaborEnUso;
  forma: VentanaDeFormaEnUso;
  precio: VentanaDePrecioEnUso;
  historial: HistorialEnUso;
}>();
</script>

<template>
  <VentanaDeLabor
    :model-value="labor.edicion.value"
    :destinos="labor.destinos"
    :fuera="labor.fuera"
    :pregunta="labor.pregunta.value"
    :errores="labor.errores.value"
    :enviando="labor.enviando.value"
    @guardar="labor.guardar"
    @cerrar="labor.cerrar"
  />
  <VentanaDeForma
    :model-value="forma.edicion.value"
    :errores="forma.errores.value"
    :enviando="forma.enviando.value"
    @guardar="forma.guardar"
    @cerrar="forma.cerrar"
  />
  <VentanaDePrecio
    :model-value="precio.edicion.value"
    :fincas="precio.opciones.value"
    :errores="precio.errores.value"
    :mensaje="precio.mensaje.value"
    :pide-motivo="precio.pideMotivo.value"
    :resumen="precio.resumen.value"
    :avisos="precio.avisosDelServidor.value"
    :enviando="precio.enviando.value"
    @guardar="precio.guardar"
    @cerrar="precio.cerrar"
  />
  <VentanaDeHistorial
    :motivo="historial.anulacion.motivo.value"
    :abierta="!!historial.forma.value"
    :titulo="historial.titulo.value"
    :filas="historial.filas.value"
    :cargando="historial.cargando.value"
    :anulando="historial.anulacion.precioId.value"
    :errores="historial.anulacion.errores.value"
    :enviando="historial.anulacion.enviando.value"
    @update:motivo="historial.anulacion.escribir"
    @empezar="historial.anulacion.empezar"
    @anular="historial.anulacion.anular"
    @cancelar="historial.anulacion.cancelar"
    @cerrar="historial.cerrar"
  />
</template>
