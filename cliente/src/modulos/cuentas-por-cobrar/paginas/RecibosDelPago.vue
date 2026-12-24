<script setup lang="ts">
import { Printer, RefreshCw } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import HojasDeRecibos from '../componentes/cobros/HojasDeRecibos.vue';
import { usarReimpresion } from '../composables/cobros/usar-reimpresion';
import AnulacionDelRecibo from '../componentes/pagos-en-caja/AnulacionDelRecibo.vue';
import { usarRecibosDelPago } from '../composables/pagos-en-caja/usar-recibos-del-pago';
import { VENTANAS_DE_PAGOS_EN_CAJA as textos } from '../textos-de-pagos-en-caja';

/** Los recibos de un pago en caja (uno o dos), cada uno con original y copia. */
const props = defineProps<{ cobroId: string }>();
const reimpresion = usarReimpresion();
const { recibos, empresa, cargando, fallo, cargar, imprimir } = usarRecibosDelPago(() => props.cobroId);
const volver = { texto: textos.titulo, ruta: { name: 'cuentas-por-cobrar.cobro-en-caja' } };
</script>

<template>
  <div class="space-y-4">
    <div class="print:hidden">
      <EncabezadoPagina
        :titulo="textos.recibos"
        descripcion="Cada recibo sale con su original para el cliente y su copia para la empresa."
        :volver="volver"
      >
        <BotonBase v-if="recibos.length > 0" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
      </EncabezadoPagina>
    </div>
    <p v-if="cargando" class="text-sm text-tierra-500 print:hidden" role="status">Preparando los recibos…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="RefreshCw"
      titulo="No se pudieron traer los recibos"
      descripcion="Revise su conexión. Solo se ven los recibos de las cajas a las que usted tiene acceso."
    >
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </EstadoVacio>
    <template v-else>
      <AnulacionDelRecibo :cobro-id="cobroId" :recibos="recibos.length" @anulado="cargar" />
      <HojasDeRecibos :recibos="recibos" :empresa="empresa" :reimpresion="reimpresion" />
    </template>
  </div>
</template>
