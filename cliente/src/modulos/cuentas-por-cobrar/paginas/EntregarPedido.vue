<script setup lang="ts">
import { reactive } from 'vue';
import { PackageCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import VentanaDeAutorizacion from '../componentes/VentanaDeAutorizacion.vue';
import VentanaDeLoteVencido from '../componentes/VentanaDeLoteVencido.vue';
import EnlaceALaVenta from '../componentes/ventas/EnlaceALaVenta.vue';
import FormularioDeEntrega from '../componentes/ventas/FormularioDeEntrega.vue';
import { usarEntrega } from '../composables/ventas/usar-entrega';
import { VENTANAS_DE_PEDIDOS as textos } from '../textos-de-pedidos';

/** Entregar un pedido: cobrar lo que falta, escoger lotes y dejarlo entregado. */
const props = defineProps<{ ventaId: string }>();
const entrega = reactive(usarEntrega(props.ventaId));
const volver = { texto: textos.titulo, ruta: { name: 'cuentas-por-cobrar.pedidos' } };
</script>

<template>
  <p v-if="entrega.carga.cargando" role="status" class="py-10 text-center text-sm">Cargando el pedido…</p>
  <FichaNoEncontrada v-else-if="!entrega.venta" titulo="Pedido" :volver="volver" />
  <div v-else class="mx-auto max-w-xl space-y-4">
    <EncabezadoPagina
      :titulo="`Entregar pedido No. ${entrega.venta.numeroImpreso ?? entrega.venta.numero}`"
      :descripcion="entrega.venta.nombreDelCliente"
      :volver="volver"
    />
    <EnlaceALaVenta :venta-id="entrega.venta.id" />
    <div v-if="entrega.carga.datos.avisoDeLotes" role="alert" class="space-y-2 text-sm text-red-700 dark:text-red-400">
      <p>{{ entrega.carga.datos.avisoDeLotes }}</p>
      <BotonBase variante="secundario" pequeno @click="entrega.carga.cargar()">Reintentar</BotonBase>
    </div>
    <p v-if="!entrega.puedeEntregarse" role="status" class="text-sm">Este pedido ya no está por entregar.</p>
    <form v-else class="space-y-4" novalidate @submit.prevent="!entrega.problema && entrega.entregar()">
      <FormularioDeEntrega
        v-model:pagos="entrega.filas.pagos"
        v-model:motivo="entrega.motivo"
        v-model:motivo-texto="entrega.motivoTexto"
        :venta="entrega.venta"
        :lotes="entrega.partes"
        :medios="entrega.carga.datos.medios"
        :solo-efectivo="entrega.carga.datos.soloEfectivo"
        :se-cobra="entrega.seCobra"
        :aviso-de-cobro="entrega.cobro?.aviso ?? null"
        :falta="entrega.falta"
        :cobrado="entrega.cobrado"
        :motivo-pedido="entrega.motivoPedido"
        :credito="entrega.credito"
        @agregar="entrega.filas.agregar"
        @lotes="entrega.cambiarLotes"
      />
      <p
        v-if="entrega.problema && entrega.problema !== entrega.cobro?.aviso"
        role="alert"
        class="text-sm text-red-700 dark:text-red-400"
      >
        {{ entrega.problema }}
      </p>
      <BotonBase
        tipo="submit"
        class="w-full"
        :icono="PackageCheck"
        :cargando="entrega.entregando"
        :deshabilitado="!!entrega.problema"
      >
        {{ entrega.textoDelBoton }}
      </BotonBase>
    </form>
    <VentanaDeAutorizacion
      :accion="entrega.autorizacionPedida === 'vender_lote_vencido' ? null : entrega.autorizacionPedida"
      :monto="entrega.montoAutorizado"
      :caja-id="entrega.venta.cajaId"
      :enviando="entrega.autorizando"
      :errores="entrega.erroresDeAutorizacion"
      @autorizar="entrega.autorizar"
      @cerrar="entrega.autorizacionPedida = null"
    />
    <VentanaDeLoteVencido
      :salida="entrega.salidaConVencidos"
      :enviando="entrega.autorizando"
      :errores="entrega.erroresDeAutorizacion"
      @autorizar="entrega.autorizarLoteVencido"
      @cerrar="entrega.autorizacionPedida = null"
    />
  </div>
</template>
