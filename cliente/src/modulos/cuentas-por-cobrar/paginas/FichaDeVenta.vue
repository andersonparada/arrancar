<script setup lang="ts">
import { Ban } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import FichaNoEncontrada from '@/modulos/core/componentes/FichaNoEncontrada.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import AvisosDeLaVenta from '../componentes/AvisosDeLaVenta.vue';
import AccionesDeLaVenta from '../componentes/ventas/AccionesDeLaVenta.vue';
import BloqueDeFactura from '../componentes/factura-electronica/BloqueDeFactura.vue';
import DevolucionesDeLaVenta from '../componentes/devoluciones-de-venta/DevolucionesDeLaVenta.vue';
import PreciosEscritosDeLaVenta from '../componentes/ventas/PreciosEscritosDeLaVenta.vue';
import EnlaceANuevaVenta from '../componentes/ventas/EnlaceANuevaVenta.vue';
import ComprobanteDeVenta from '../componentes/ComprobanteDeVenta.vue';
import DestinoDeLaVenta from '../componentes/DestinoDeLaVenta.vue';
import DineroDeLaVentaAnulada from '../componentes/ventas/DineroDeLaVentaAnulada.vue';
import VentanaDeAnulacion from '../componentes/VentanaDeAnulacion.vue';
import FichaDeFactura from '../componentes/venta-con-factura/FichaDeFactura.vue';
import AccionesDeLaFactura from '../componentes/venta-con-factura/AccionesDeLaFactura.vue';
import { usarFichaDeVenta } from '../composables/usar-ficha-de-venta';
import { rutaDeCobrarAhora } from '../composables/venta-con-factura/cobrar-ahora';
import { numeroDeFactura } from '../composables/venta-con-factura/detalles-de-factura';
import { VENTANAS_CUENTAS_POR_COBRAR as textos } from '../textos';

const props = defineProps<{ ventaId: string }>();
const sesion = usarSesion();
const ruta = useRoute();
const ficha = usarFichaDeVenta(props.ventaId, ruta.query.anular === '1');
const { venta, forma, cargando, anulable, devolver, porEntregar, conRecibos, descripcion, anulacion } = ficha;
const { devoluciones, falloDeDevoluciones } = ficha;
const volver = computed(() => {
  if (ruta.query.de === 'ventas') {
    return { texto: `Volver a ${textos.ventas.titulo}`, ruta: { name: 'cuentas-por-cobrar.ventas' } };
  }
  // La certificada en el Mostrador también lleva factura, pero no vino de «Venta con factura».
  const transcrita = !!venta.value?.factura && !venta.value.facturaElectronica;
  const conFactura = transcrita && sesion.puede('cuentas-por-cobrar.dte.transcribir');
  const destino = conFactura ? textos.ventaConFactura : textos.mostrador;
  const name = conFactura ? 'cuentas-por-cobrar.venta-con-factura' : 'cuentas-por-cobrar.mostrador';
  return { texto: `Volver a ${destino.titulo}`, ruta: { name } };
});
const cobrar = computed(() => (ruta.query.cobrar === '1' && venta.value ? rutaDeCobrarAhora(venta.value) : null));
const titulo = computed(() => {
  const factura = venta.value?.factura;
  if (factura) return `Factura ${factura.tipoDte} ${numeroDeFactura(factura)}`;
  if (venta.value?.facturaElectronica) return `Venta No. ${venta.value.numero}`;
  return `${forma.value.tituloDelComprobante} No. ${venta.value?.numeroImpreso ?? venta.value?.numero}`;
});
</script>

<template>
  <p v-if="cargando" role="status" class="py-10 text-center text-tierra-600 dark:text-tierra-300">Cargando la venta…</p>
  <div v-else-if="venta" class="space-y-4">
    <EncabezadoPagina class="print:hidden" :titulo="titulo" :descripcion="descripcion" :volver="volver" />
    <AvisosDeLaVenta :venta="venta" />
    <DestinoDeLaVenta :venta="venta" />
    <PreciosEscritosDeLaVenta :venta="venta" />
    <BloqueDeFactura
      v-if="venta.facturaElectronica"
      :venta="venta"
      :empresa="sesion.empresa?.nombre ?? ''"
      :por-entregar="porEntregar"
      :con-recibos="conRecibos"
      :actualizar="ficha.cargar"
      :refrescar="ficha.refrescar"
      @anular="anulacion.abierta.value = true"
    />
    <template v-else-if="venta.factura">
      <FichaDeFactura :venta="venta" />
      <AccionesDeLaFactura
        :venta-id="venta.id"
        :con-recibos="conRecibos"
        :anulable="anulable"
        :devolver="devolver"
        :cobrar="cobrar"
        @anular="anulacion.abierta.value = true"
      />
    </template>
    <ComprobanteDeVenta
      v-else
      :venta="venta"
      :empresa="sesion.empresa?.nombre ?? ''"
      :titulo="forma.tituloDelComprobante"
      :plantilla="forma.plantilla"
      reimpresion
    >
      <template #acciones>
        <AccionesDeLaVenta
          :venta-id="venta.id"
          :por-entregar="porEntregar"
          :con-recibos="conRecibos"
          :devolver="devolver"
        />
        <EnlaceANuevaVenta />
        <BotonBase
          v-if="anulable"
          v-permiso="'cuentas-por-cobrar.ventas.anular'"
          variante="peligro"
          :icono="Ban"
          @click="anulacion.abierta.value = true"
        >
          Anular
        </BotonBase>
      </template>
    </ComprobanteDeVenta>
    <DevolucionesDeLaVenta :venta="venta" :devoluciones="devoluciones" :fallo="falloDeDevoluciones" />
    <DineroDeLaVentaAnulada v-if="venta.estado === 'anulada'" :venta="venta" class="print:hidden" />
    <VentanaDeAnulacion
      :abierta="anulacion.abierta.value"
      :venta="venta"
      :previos="anulacion.previos.value"
      :enviando="anulacion.anulando.value"
      :errores="anulacion.errores.value"
      :archivo="anulacion.soporte.archivo.value"
      :subiendo="anulacion.soporte.subiendo.value"
      @subir="anulacion.soporte.subir"
      @quitar="anulacion.soporte.quitar"
      @anular="anulacion.anular"
      @cerrar="anulacion.abierta.value = false"
    />
  </div>
  <FichaNoEncontrada v-else :titulo="textos.venta.ficha" :volver="volver" />
</template>
