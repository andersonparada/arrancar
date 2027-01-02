<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisoDeVentaSinConfirmar from '../componentes/AvisoDeVentaSinConfirmar.vue';
import VentanaDeAutorizacion from '../componentes/VentanaDeAutorizacion.vue';
import DetalleDeLaFactura from '../componentes/venta-con-factura/DetalleDeLaFactura.vue';
import EstadoDeLaFactura from '../componentes/venta-con-factura/EstadoDeLaFactura.vue';
import LigaEnVentaConFactura from '../componentes/venta-con-factura/LigaEnVentaConFactura.vue';
import RequisitosDeLaFactura from '../componentes/venta-con-factura/RequisitosDeLaFactura.vue';
import TarjetaDeLaFactura from '../componentes/venta-con-factura/TarjetaDeLaFactura.vue';
import { usarBloqueosDeLaFactura } from '../composables/venta-con-factura/usar-bloqueos-de-la-factura';
import { usarVentaConFactura } from '../composables/venta-con-factura/usar-venta-con-factura';
import type { AccionConMonto } from '../servicios/autorizaciones.api';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const venta = usarVentaConFactura();
const { catalogo, puesto, lectura, factura, localidades, lineas, cliente } = venta;
const { cobro, errores, registrada, vuelta, tipo } = venta;
// Aquí no se ofrecen lotes vencidos: toda autorización que se pida lleva un monto.
const porAutorizar = computed(() => cobro.autorizacionPedida.value as AccionConMonto | null);
const { sinPermisoDeDirecta, sinTurno } = usarBloqueosDeLaFactura(puesto);
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-4">
    <EncabezadoPagina v-bind="VENTANAS_CUENTAS_POR_COBRAR.ventaConFactura" />
    <AvisoDeVentaSinConfirmar :cobro="cobro" @soltada="venta.limpiar" />
    <EstadoDeLaFactura
      :cargando="catalogo.cargando.value"
      :catalogo="catalogo.fallo.value"
      :bodega="lectura.fallo.value"
      :registrada="registrada"
      @reintentar-catalogo="catalogo.cargar"
      @reintentar-bodega="lectura.recargar"
    />
    <template v-if="!catalogo.cargando.value && !catalogo.fallo.value">
      <RequisitosDeLaFactura
        :inscrita="catalogo.datos.value.pideMotivoDeControl"
        :hay-cajas="catalogo.datos.value.cajas.length > 0"
        :hay-localidades="localidades.length > 0"
        :hay-productos="lineas.ofrecidos.value.length > 0"
        :sin-turno="sinTurno"
        :sin-permiso-de-directa="sinPermisoDeDirecta"
        :sin-tipos="tipo.motivo"
        @revisar="puesto.buscarTurno"
      />
      <form :key="vuelta" class="space-y-4" autocomplete="off" @submit.prevent="venta.registrar">
        <TarjetaDeLaFactura
          v-model="factura"
          v-model:caja-id="puesto.cajaId.value"
          :hoy="lectura.existencias.value?.hoy ?? ''"
          :localidades="localidades"
          :cajas="catalogo.datos.value.cajas"
          :errores="errores.datos.value"
          :cliente="cliente"
          :tipo="tipo"
          :caja-fija="cobro.sinConfirmar.value"
        />
        <LigaEnVentaConFactura :liga="venta.liga" />
        <DetalleDeLaFactura :venta="venta" :sin-turno="sinTurno" />
      </form>
    </template>
    <VentanaDeAutorizacion
      v-bind="{ accion: porAutorizar, cajaId: puesto.cajaId.value }"
      :monto="cobro.montoAutorizado.value"
      :enviando="cobro.autorizando.value"
      :errores="cobro.erroresDeAutorizacion.value"
      @autorizar="cobro.autorizar"
      @cerrar="cobro.cancelarAutorizacion"
    />
  </div>
</template>
