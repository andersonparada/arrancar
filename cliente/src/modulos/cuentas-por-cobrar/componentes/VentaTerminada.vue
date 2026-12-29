<script setup lang="ts">
import { AL_EMITIR } from '../composables/cobros/usar-reimpresion';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { FormaDelMostrador } from '../servicios/mostrador.api';
import type { Venta } from '../servicios/ventas.api';
import AvisosDeLaVenta from './AvisosDeLaVenta.vue';
import ComprobanteDeVenta from './ComprobanteDeVenta.vue';
import FacturaTerminada from './factura-electronica/FacturaTerminada.vue';

/** La venta recién registrada en el mostrador: su comprobante y a dónde seguir. */
defineProps<{ venta: Venta; empresa: string; forma: FormaDelMostrador }>();
defineEmits<{ nueva: [] }>();
</script>

<template>
  <AvisosDeLaVenta :venta="venta" />
  <FacturaTerminada v-if="forma.certificador" :venta="venta" :empresa="empresa" @nueva="$emit('nueva')" />
  <ComprobanteDeVenta
    v-else
    :venta="venta"
    :empresa="empresa"
    :titulo="forma.tituloDelComprobante"
    :plantilla="forma.plantilla"
    :reimpresion="false"
  >
    <template #acciones>
      <BotonBase @click="$emit('nueva')">Nueva venta</BotonBase>
      <RouterLink
        v-if="venta.recibos?.length"
        v-permiso="'cuentas-por-cobrar.ventas.ver'"
        class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 dark:ring-tierra-700"
        :to="{ name: 'cuentas-por-cobrar.venta.recibos', params: { ventaId: venta.id }, query: AL_EMITIR }"
      >
        Imprimir {{ venta.recibos.length > 1 ? 'los recibos' : 'el recibo' }} de pago
      </RouterLink>
      <RouterLink
        v-permiso="'cuentas-por-cobrar.ventas.ver'"
        class="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 dark:ring-tierra-700"
        :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: venta.id } }"
      >
        Ver la ficha
      </RouterLink>
    </template>
  </ComprobanteDeVenta>
</template>
