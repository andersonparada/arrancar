<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { resumenDeAnulacion } from '../../composables/saldos/usar-anulacion-de-cobro';
import { resumenDeAnularAjuste } from '../../composables/saldos/usar-anular-ajuste';
import { resumenDeQuitarDelCobro } from '../../composables/saldos/usar-quitar-de-cobro';
import { resumenDeQuitarRetencion } from '../../composables/saldos/usar-quitar-retencion';
import type { AccionesDelCobro } from '../../composables/saldos/usar-acciones-del-cobro';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import VentanaDeAutorizacionDeCaja from '../VentanaDeAutorizacionDeCaja.vue';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';

/** Las ventanas de la ficha de un cobro: cada una dice qué va a pasar antes de pedir el motivo. */
const props = defineProps<{ acciones: AccionesDelCobro; cobro: CobroConDetalle }>();
const { anulacion, quitar, retencion, ajuste } = props.acciones;
const sesion = usarSesion();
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
    v-model="retencion.edicion.value"
    :abierta="retencion.abierta.value"
    titulo="Quitar la retención"
    :resumen="retencion.elegida.value ? resumenDeQuitarRetencion(retencion.elegida.value) : ''"
    texto-del-boton="Quitar la retención"
    :enviando="retencion.enviando.value"
    :errores="retencion.errores.value"
    @cerrar="retencion.cerrar"
    @guardar="retencion.guardar"
  >
    <RouterLink
      v-if="sesion.puede('libro-de-ventas.retenciones.ver')"
      class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300"
      :to="{ name: 'libro-de-ventas.retenciones' }"
    >
      Ver las retenciones
    </RouterLink>
  </VentanaDeMotivo>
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
    :accion="segunda.operacion.value?.accion"
    :caja-id="segunda.operacion.value?.cajaId"
    :mensaje="segunda.mensaje.value"
    :enviando="segunda.enviando.value"
    @cerrar="segunda.cancelar"
    @autorizar="segunda.autorizar"
  />
</template>
