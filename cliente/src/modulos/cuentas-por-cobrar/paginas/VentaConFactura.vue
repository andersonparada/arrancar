<script setup lang="ts">
import { computed } from 'vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AvisoDeVentaSinConfirmar from '../componentes/AvisoDeVentaSinConfirmar.vue';
import VentanaDeAutorizacion from '../componentes/VentanaDeAutorizacion.vue';
import CuadreDeFactura from '../componentes/venta-con-factura/CuadreDeFactura.vue';
import EstadoDeLaFactura from '../componentes/venta-con-factura/EstadoDeLaFactura.vue';
import LigaEnVentaConFactura from '../componentes/venta-con-factura/LigaEnVentaConFactura.vue';
import PagoDeFactura from '../componentes/venta-con-factura/PagoDeFactura.vue';
import RenglonesDeFactura from '../componentes/venta-con-factura/RenglonesDeFactura.vue';
import RequisitosDeLaFactura from '../componentes/venta-con-factura/RequisitosDeLaFactura.vue';
import TarjetaDeLaFactura from '../componentes/venta-con-factura/TarjetaDeLaFactura.vue';
import { usarBloqueosDeLaFactura } from '../composables/venta-con-factura/usar-bloqueos-de-la-factura';
import { usarVentaConFactura } from '../composables/venta-con-factura/usar-venta-con-factura';
import type { AccionConMonto } from '../servicios/autorizaciones.api';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const venta = usarVentaConFactura();
const {
  catalogo,
  puesto,
  lectura,
  factura,
  localidades,
  lineas,
  cliente,
  pago,
  problema,
  cobro,
  errores,
  registrada,
  vuelta,
  tipo,
} = venta;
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
        <TarjetaBase>
          <h2 class="mb-3 font-semibold">Lo que dice la factura</h2>
          <RenglonesDeFactura
            v-model="lineas.lineas.value"
            :productos="lineas.ofrecidos.value"
            :carrito="lineas.carrito.value"
            :detalles="lineas.detalles.value"
            :elegibles="lineas.opciones"
            :errores="errores.lineas.value"
            @agregar="lineas.agregar"
            @quitar="lineas.quitar"
            v-on="{ producto: lineas.elegirProducto, lotes: lineas.cambiarLotes }"
          />
        </TarjetaBase>
        <PagoDeFactura
          v-model:condicion="factura.condicion"
          v-model:pagos="pago.pagos.value"
          :condiciones="pago.condiciones.value"
          :medios="pago.medios.value"
          :total="lineas.totales.value.total"
          :pagado="pago.pagado.value"
          :sin-salida="pago.sinSalida.value"
          :aviso-de-efectivo="pago.avisoDeEfectivo.value"
          @agregar="pago.agregar"
        />
        <TarjetaBase>
          <CuadreDeFactura
            :total-impreso="factura.total"
            :empezada="lineas.lineas.value.some((linea) => !!linea.cantidad.trim())"
            :totales="lineas.totales.value"
            :problema="sinTurno ? 'La caja no tiene turno abierto.' : problema"
            :rechazo="errores.rechazo.value"
            :enviando="cobro.cobrando.value"
          />
        </TarjetaBase>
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
