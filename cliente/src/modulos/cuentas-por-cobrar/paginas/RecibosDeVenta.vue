<script setup lang="ts">
import { Printer, ReceiptText, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import HojasDeRecibos from '../componentes/cobros/HojasDeRecibos.vue';
import { usarReimpresion } from '../composables/cobros/usar-reimpresion';
import { usarRecibosDeLaVenta } from '../composables/ventas/usar-recibos-de-la-venta';
import { VENTANAS_DE_PEDIDOS as textos } from '../textos-de-pedidos';

/** Los recibos del pago inicial o del anticipo de una venta. */
const props = defineProps<{ ventaId: string }>();
const reimpresion = usarReimpresion();
const { recibos, empresa, cargando, fallo, cargar, imprimir } = usarRecibosDeLaVenta(props.ventaId);
const volver = {
  texto: 'Volver a la venta',
  ruta: { name: 'cuentas-por-cobrar.venta', params: { ventaId: props.ventaId } },
};
</script>

<template>
  <div class="space-y-4">
    <div class="print:hidden">
      <EncabezadoPagina :titulo="textos.recibos" :volver="volver">
        <BotonBase v-if="recibos.length > 0" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </EncabezadoPagina>
    </div>
    <p v-if="cargando" class="text-sm text-tierra-500 print:hidden" role="status">Preparando los recibos…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudieron traer los recibos"
      descripcion="Revise su conexión."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="recibos.length === 0"
      :icono="ReceiptText"
      titulo="Esta venta no tiene recibos de pago"
      descripcion="Solo salen recibos cuando hay un pago inicial al fiado o un anticipo de un pedido."
    />
    <HojasDeRecibos v-else :recibos="recibos" :empresa="empresa" :reimpresion="reimpresion" />
  </div>
</template>
