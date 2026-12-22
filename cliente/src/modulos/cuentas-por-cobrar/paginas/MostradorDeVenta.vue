<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import AvisoDeExistencias from '../componentes/AvisoDeExistencias.vue';
import ComprobanteDeVenta from '../componentes/ComprobanteDeVenta.vue';
import EncabezadoDelMostrador from '../componentes/EncabezadoDelMostrador.vue';
import EstadoDelMostrador from '../componentes/EstadoDelMostrador.vue';
import PantallaBloqueada from '../componentes/PantallaBloqueada.vue';
import VentaEnCurso from '../componentes/VentaEnCurso.vue';
import VentanasDelMostrador from '../componentes/VentanasDelMostrador.vue';
import { usarMostrador } from '../composables/usar-mostrador';
import { VENTANAS_CUENTAS_POR_COBRAR as textos } from '../textos';

const mostrador = usarMostrador();
const { sesion, catalogo, puesto, carrito, busqueda, cobro, bloqueo, existencia } = mostrador;
const { cobroAbierto, productoConDescuento, nuevaVenta } = mostrador;
const cajas = computed(() => catalogo.datos.value.cajas);
const listo = computed(() => puesto.puedeVender.value && !catalogo.cargando.value);
</script>

<template>
  <div :inert="bloqueo.bloqueado.value || undefined" class="space-y-4 pb-24 lg:pb-0">
    <EncabezadoPagina
      class="print:hidden"
      :titulo="textos.mostrador.titulo"
      :descripcion="textos.mostrador.descripcion"
    />
    <ComprobanteDeVenta
      v-if="cobro.venta.value && puesto.forma.value"
      :venta="cobro.venta.value"
      :empresa="sesion.empresa?.nombre ?? ''"
      :titulo="puesto.forma.value.tituloDelComprobante"
      :plantilla="puesto.forma.value.plantilla"
      :reimpresion="false"
    >
      <template #acciones>
        <BotonBase @click="nuevaVenta">Nueva venta</BotonBase>
        <RouterLink
          v-permiso="'cuentas-por-cobrar.ventas.ver'"
          class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 dark:ring-tierra-700"
          :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: cobro.venta.value.id } }"
        >
          Ver la ficha
        </RouterLink>
      </template>
    </ComprobanteDeVenta>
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
      <AvisoDeExistencias
        v-if="listo"
        :caja-id="puesto.cajaId.value"
        :existencias="existencia.existencias.value"
        :fallo="existencia.fallo.value"
        @reintentar="existencia.recargar"
      />
      <VentaEnCurso
        v-if="listo"
        v-model:texto="busqueda.texto.value"
        v-model:categoria="busqueda.categoria.value"
        :productos="busqueda.visibles.value"
        :categorias="busqueda.categorias.value"
        :hay-productos="busqueda.hayProductos.value"
        :pausado="cobroAbierto"
        :lineas="carrito.lineas.value"
        :totales="carrito.totales.value"
        :problema="existencia.problema.value"
        :estados="existencia.estados.value"
        :detalles="existencia.detalles.value"
        :puede-cobrar="listo"
        @elegir="existencia.elegir"
        @lote="carrito.cambiarLote"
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
    v-model:producto-con-descuento="productoConDescuento"
    :lineas="carrito.lineas.value"
    :total-en-centavos="carrito.totales.value.total"
    :medios="mostrador.medios.value"
    :motivo-pedido="cobro.motivoPedido.value"
    :cobrando="cobro.cobrando.value"
    :autorizacion="cobro.autorizacionPedida.value"
    :monto-autorizado="mostrador.montoAutorizado.value"
    :autorizando="cobro.autorizando.value"
    :errores-de-autorizacion="cobro.erroresDeAutorizacion.value"
    @cobrar="cobro.cobrar"
    @autorizar="cobro.autorizar"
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
