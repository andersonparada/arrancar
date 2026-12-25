<script setup lang="ts">
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import VentanaDeAutorizacion from '../componentes/VentanaDeAutorizacion.vue';
import CuadreDeFactura from '../componentes/venta-con-factura/CuadreDeFactura.vue';
import DatosDeLaFactura from '../componentes/venta-con-factura/DatosDeLaFactura.vue';
import PagoDeFactura from '../componentes/venta-con-factura/PagoDeFactura.vue';
import RenglonesDeFactura from '../componentes/venta-con-factura/RenglonesDeFactura.vue';
import RequisitosDeLaFactura from '../componentes/venta-con-factura/RequisitosDeLaFactura.vue';
import ClienteDeLaVenta from '../componentes/ventas/ClienteDeLaVenta.vue';
import { usarVentaConFactura } from '../composables/venta-con-factura/usar-venta-con-factura';
import type { AccionConMonto } from '../servicios/autorizaciones.api';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const textos = VENTANAS_CUENTAS_POR_COBRAR.ventaConFactura;
const sesion = usarSesion();
const venta = usarVentaConFactura();
const { catalogo, puesto, lectura, factura, localidades, lineas, cliente, pago, problema, cobro, rechazo } = venta;
const { cargando } = catalogo;
// Aquí no se ofrecen lotes vencidos: toda autorización que se pida lleva un monto.
const porAutorizar = computed(() => cobro.autorizacionPedida.value as AccionConMonto | null);
const sinPermisoDeDirecta = computed(
  () => puesto.esDirecta.value && !sesion.puede('cuentas-por-cobrar.ventas.vender-sin-turno'),
);
const sinTurno = computed(
  () => !!puesto.caja.value && !puesto.esDirecta.value && !puesto.turno.value && !puesto.buscando.value,
);
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <p v-if="cargando" role="status" class="py-10 text-center">Cargando…</p>
    <template v-else>
      <RequisitosDeLaFactura
        :inscrita="catalogo.datos.value.pideMotivoDeControl"
        :hay-cajas="catalogo.datos.value.cajas.length > 0"
        :hay-localidades="localidades.length > 0"
        :hay-productos="lineas.ofrecidos.value.length > 0"
        :sin-turno="sinTurno"
        :sin-permiso-de-directa="sinPermisoDeDirecta"
        @revisar="puesto.buscarTurno"
      />
      <form class="space-y-4" autocomplete="off" @submit.prevent="venta.registrar">
        <TarjetaBase>
          <h2 class="mb-3 font-semibold">La factura</h2>
          <DatosDeLaFactura
            v-model="factura"
            v-model:caja-id="puesto.cajaId.value"
            :hoy="lectura.existencias.value?.hoy ?? ''"
            :localidades="localidades"
            :cajas="catalogo.datos.value.cajas"
          />
          <div class="mt-4">
            <ClienteDeLaVenta
              v-model:buscador="cliente.buscador.value"
              v-model:texto="cliente.busqueda.texto.value"
              :cliente="cliente.cliente.value"
              obligatorio
              sin-enfocar
              :resultados="cliente.busqueda.resultados.value"
              :buscando="cliente.busqueda.buscando.value"
              :buscado="cliente.busqueda.buscado.value"
              :credito="cliente.credito.value"
              :fallo-de-credito="cliente.fallo.value"
              @elegir="cliente.elegir"
            />
          </div>
        </TarjetaBase>
        <TarjetaBase>
          <h2 class="mb-3 font-semibold">Lo que dice la factura</h2>
          <RenglonesDeFactura
            v-model="lineas.lineas.value"
            :productos="lineas.ofrecidos.value"
            :carrito="lineas.carrito.value"
            :detalles="lineas.detalles.value"
            @agregar="lineas.agregar"
            @quitar="lineas.quitar"
            @producto="lineas.elegirProducto"
          />
        </TarjetaBase>
        <TarjetaBase>
          <h2 class="mb-3 font-semibold">El pago</h2>
          <PagoDeFactura
            v-model:condicion="factura.condicion"
            v-model:pagos="pago.pagos.value"
            :condiciones="pago.condiciones.value"
            :medios="pago.medios.value"
            :total="lineas.totales.value.total"
            :pagado="pago.pagado.value"
            @agregar="pago.agregar"
          />
        </TarjetaBase>
        <TarjetaBase>
          <CuadreDeFactura
            :total-impreso="factura.total"
            :empezada="lineas.lineas.value.some((linea) => !!linea.cantidad.trim())"
            :totales="lineas.totales.value"
            :problema="sinTurno ? 'La caja no tiene turno abierto.' : problema"
            :rechazo="rechazo"
            :enviando="cobro.cobrando.value"
          />
        </TarjetaBase>
      </form>
    </template>
    <VentanaDeAutorizacion
      :accion="porAutorizar"
      :monto="cobro.montoAutorizado.value"
      :enviando="cobro.autorizando.value"
      :errores="cobro.erroresDeAutorizacion.value"
      @autorizar="cobro.autorizar"
      @cerrar="cobro.cancelarAutorizacion"
    />
  </div>
</template>
