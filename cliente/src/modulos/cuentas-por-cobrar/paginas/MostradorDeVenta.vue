<script setup lang="ts">
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import AvisosDelDia from '../componentes/AvisosDelDia.vue';
import EncabezadoDelMostrador from '../componentes/EncabezadoDelMostrador.vue';
import EstadoDelMostrador from '../componentes/EstadoDelMostrador.vue';
import PantallaBloqueada from '../componentes/PantallaBloqueada.vue';
import VentaEnCurso from '../componentes/VentaEnCurso.vue';
import VentanasDelMostrador from '../componentes/VentanasDelMostrador.vue';
import VentaTerminada from '../componentes/VentaTerminada.vue';
import { usarMostrador } from '../composables/usar-mostrador';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const textos = VENTANAS_CUENTAS_POR_COBRAR.mostrador;
const mostrador = usarMostrador();
const { sesion, catalogo, puesto, carrito, cobro, bloqueo, dia, cajas, listo } = mostrador;
const { existencia, menu, busqueda } = dia;
const { cobroAbierto, productoConDescuento, nuevaVenta, esPedido } = mostrador;
// Recargar o cerrar perdería la venta armada; ya cobrada, no se pregunta.
usarAvisoAlSalir(() => carrito.lineas.value.length > 0 && !cobro.venta.value);
</script>

<template>
  <div :inert="bloqueo.bloqueado.value || undefined" class="space-y-4 pb-24 lg:pb-0">
    <EncabezadoPagina class="print:hidden" :titulo="textos.titulo" :descripcion="textos.descripcion" />
    <VentaTerminada
      v-if="cobro.venta.value && puesto.forma.value"
      :venta="cobro.venta.value"
      :empresa="sesion.empresa?.nombre ?? ''"
      :forma="puesto.forma.value"
      @nueva="nuevaVenta"
    />
    <template v-else>
      <EncabezadoDelMostrador
        v-if="cajas.length > 0"
        v-model:caja-id="puesto.cajaId.value"
        v-model:forma-id="puesto.formaId.value"
        :cajas="cajas"
        :formas="puesto.formas.value"
        :turno="puesto.turno.value"
        :es-directa="puesto.esDirecta.value"
        @bloquear="bloqueo.bloquear"
      />
      <AvisosDelDia
        v-if="listo"
        v-model:menu="menu.elegido.value"
        :caja-id="puesto.cajaId.value"
        :existencias="existencia.existencias.value"
        :fallo-de-existencias="existencia.fallo.value"
        :menus="menu.menus.value"
        :fallo-del-menu="menu.fallo.value"
        @reintentar-existencias="existencia.recargar"
        @reintentar-menu="menu.recargar"
      />
      <VentaEnCurso
        v-if="listo"
        v-model:texto="busqueda.texto.value"
        v-model:categoria="busqueda.categoria.value"
        :productos="dia.visibles.value"
        :categorias="busqueda.categorias.value"
        :hay-productos="busqueda.hayProductos.value"
        :pausado="cobroAbierto"
        :lineas="carrito.lineas.value"
        :totales="carrito.totales.value"
        :problema="existencia.problema.value"
        :estados="dia.estados.value"
        :detalles="dia.detalles.value"
        :puede-cobrar="listo"
        @elegir="existencia.elegir"
        v-on="{ lotes: carrito.cambiarLotes, precio: carrito.cambiarPrecio }"
        @leido="busqueda.leerCodigo"
        @sumar="carrito.sumar"
        @cantidad="carrito.cambiarCantidad"
        @descuento="productoConDescuento = $event"
        @quitar="carrito.quitar"
        @vaciar="carrito.vaciar"
        @cobrar="cobroAbierto = true"
      />
      <EstadoDelMostrador
        v-else
        :cargando="catalogo.cargando.value"
        :fallo="catalogo.fallo.value"
        :hay-cajas="cajas.length > 0"
        :caja-nombre="puesto.caja.value?.nombre ?? null"
        :hay-formas="puesto.formas.value.length > 0"
        :sin-turno="!puesto.esDirecta.value && !puesto.turno.value"
        :buscando-turno="puesto.buscando.value"
        @reintentar="catalogo.cargar"
        @revisar-turno="puesto.buscarTurno"
      />
    </template>
  </div>
  <VentanasDelMostrador
    v-model:cobro-abierto="cobroAbierto"
    v-model:es-pedido="esPedido"
    v-model:producto-con-descuento="productoConDescuento"
    :problema-sin-pedido="existencia.problemaSinPedido.value"
    :lineas="carrito.lineas.value"
    :total-en-centavos="carrito.totales.value.total"
    :medios="mostrador.medios.value"
    :motivo-pedido="catalogo.datos.value.pideMotivoDeControl || cobro.motivoPedido.value"
    :cobrando="cobro.cobrando.value"
    :autorizacion="cobro.autorizacionPedida.value"
    :monto-autorizado="cobro.montoAutorizado.value"
    :caja-id="puesto.cajaId.value"
    :salida-con-vencidos="cobro.salidaConVencidos.value"
    :permisos="mostrador.permisos.value"
    :autorizando="cobro.autorizando.value"
    :errores-de-autorizacion="cobro.erroresDeAutorizacion.value"
    @cobrar="cobro.cobrar"
    @autorizar="cobro.autorizar"
    @autorizar-lote-vencido="cobro.autorizarLoteVencido"
    @cancelar-autorizacion="cobro.cancelarAutorizacion"
    @descontar="carrito.descontar"
  />
  <PantallaBloqueada
    v-if="bloqueo.bloqueado.value"
    :usuario-actual="sesion.usuario?.usuario ?? ''"
    :entrando="bloqueo.entrando.value"
    :errores="bloqueo.errores.value"
    @entrar="bloqueo.entrar"
  />
</template>
