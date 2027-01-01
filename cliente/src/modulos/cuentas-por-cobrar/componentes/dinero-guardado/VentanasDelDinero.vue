<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { AccionesDelDinero } from '../../composables/dinero-guardado/usar-acciones-del-dinero';
import { usarPagoDesdeLasDeudas } from '../../composables/dinero-guardado/paga-desde-las-deudas';
import VentanaDeMotivo from '../VentanaDeMotivo.vue';
import VentanaDeAjuste from './VentanaDeAjuste.vue';
import VentanaDeConteo from './VentanaDeConteo.vue';
import VentanaDeSalida from './VentanaDeSalida.vue';

/** Las cuatro ventanas de «Dinero guardado». */
const props = defineProps<{ acciones: AccionesDelDinero }>();
const { salida, conteo, ajuste, anulacion } = props.acciones;
const sesion = usarSesion();
const { pagaDesdeLasDeudas, comprasPagadas } = usarPagoDesdeLasDeudas();
const conDepositos = sesion.moduloActivo('bancos') && sesion.puede('cuentas-por-cobrar.cobros.depositar-efectivo');
</script>

<template>
  <VentanaDeSalida
    v-model="salida.edicion.value"
    :abierta="salida.abierta.value"
    :enviando="salida.enviando.value"
    :errores="salida.errores.value"
    :destinos="salida.destinos.value"
    :conceptos="salida.conceptos.value"
    :motivo-obligatorio="salida.motivoObligatorio.value"
    :con-libro-de-compras="sesion.moduloActivo('libro-de-compras')"
    :con-cuentas-por-pagar="pagaDesdeLasDeudas()"
    :con-compras-pagadas="comprasPagadas()"
    :con-depositos="conDepositos"
    @cerrar="salida.cerrar"
    @guardar="salida.guardar"
  />
  <VentanaDeConteo
    v-model="conteo.edicion.value"
    :abierta="conteo.abierta.value"
    :enviando="conteo.enviando.value"
    :errores="conteo.errores.value"
    :total="conteo.total.value"
    @cerrar="conteo.cerrar"
    @guardar="conteo.guardar"
  />
  <VentanaDeAjuste
    v-model="ajuste.edicion.value"
    :abierta="ajuste.abierta.value"
    :enviando="ajuste.enviando.value"
    :errores="ajuste.errores.value"
    :conteo="ajuste.conteo.value"
    @cerrar="ajuste.cerrar"
    @guardar="ajuste.guardar"
  />
  <VentanaDeMotivo
    v-model="anulacion.edicion.value"
    :abierta="anulacion.abierta.value"
    :titulo="anulacion.pedida.value?.titulo ?? ''"
    :resumen="anulacion.pedida.value?.resumen ?? ''"
    :texto-del-boton="anulacion.pedida.value?.titulo ?? ''"
    :enviando="anulacion.enviando.value"
    :errores="anulacion.errores.value"
    @cerrar="anulacion.cerrar"
    @guardar="anulacion.guardar"
  />
</template>
