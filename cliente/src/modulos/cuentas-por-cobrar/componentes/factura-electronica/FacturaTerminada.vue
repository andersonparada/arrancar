<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { mensajeDelMostrador, ofreceConstancia } from '../../composables/factura-electronica/mensajes-de-factura';
import { usarArchivosDeFactura } from '../../composables/factura-electronica/usar-archivos-de-factura';
import { usarEsperaDeFactura } from '../../composables/factura-electronica/usar-espera-de-factura';
import { vueltoDeLaVenta } from '../../composables/factura-electronica/vuelto-de-la-venta';
import type { Venta } from '../../servicios/ventas.api';
import BotonesDeFactura from './BotonesDeFactura.vue';
import ConstanciaDePago from './ConstanciaDePago.vue';
import MensajeDeLaFactura from './MensajeDeLaFactura.vue';

/** La venta recién registrada con factura electrónica: el vuelto, en qué va la factura y la venta siguiente a un toque. */
const props = defineProps<{ venta: Venta; empresa: string }>();
defineEmits<{ nueva: [] }>();
const sesion = usarSesion();
const { factura, agotado, esperando, consultando, consultar } = usarEsperaDeFactura(props.venta.id);
const { ocupado, hacer } = usarArchivosDeFactura(props.venta.id, 'mostrador');
const mensaje = computed(() => mensajeDelMostrador(factura.value, agotado.value));
const vuelto = computed(() => vueltoDeLaVenta(props.venta));
const conConstancia = computed(
  () =>
    !esperando.value &&
    ofreceConstancia(props.venta, factura.value, sesion.config('cuentas-por-cobrar.fel.constancia_de_pago', 'ofrecer')),
);
const constancia = ref(false);
const imprimir = () => window.print();
const enlace =
  'inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 dark:ring-tierra-700';
</script>

<template>
  <div class="space-y-4">
    <p class="text-center print:hidden">
      Venta {{ venta.numero }} · <strong class="tabular-nums">{{ formatearMonto(venta.total) }}</strong>
      <span v-if="vuelto" class="block text-3xl font-bold tabular-nums">Vuelto: {{ formatearMonto(vuelto) }}</span>
    </p>
    <MensajeDeLaFactura
      class="print:hidden"
      :mensaje="mensaje"
      :esperando="esperando"
      :practica="factura?.esDePractica"
    />
    <div class="flex flex-wrap justify-center gap-2 print:hidden">
      <BotonesDeFactura
        v-if="factura?.estado === 'certificada'"
        :tiene-pdf="factura.tienePdf"
        :ocupado="ocupado"
        @hacer="hacer"
      />
      <BotonBase
        v-else-if="!esperando && factura?.estado !== 'pedido'"
        variante="secundario"
        :cargando="consultando"
        @click="consultar"
      >
        Revisar otra vez
      </BotonBase>
      <BotonBase v-if="conConstancia && !constancia" variante="secundario" @click="constancia = true">
        Constancia de pago
      </BotonBase>
      <BotonBase @click="$emit('nueva')">Nueva venta</BotonBase>
      <RouterLink
        v-permiso="'cuentas-por-cobrar.ventas.ver'"
        :class="enlace"
        :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: venta.id } }"
      >
        Ver la ficha
      </RouterLink>
    </div>
    <template v-if="constancia && conConstancia">
      <ConstanciaDePago :venta="venta" :empresa="empresa" />
      <p class="text-center print:hidden"><BotonBase @click="imprimir">Imprimir la constancia</BotonBase></p>
    </template>
  </div>
</template>
