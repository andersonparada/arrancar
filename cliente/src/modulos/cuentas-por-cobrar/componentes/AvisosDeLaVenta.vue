<script setup lang="ts">
import { computed } from 'vue';
import XmlDeLaFactura from './factura-electronica/XmlDeLaFactura.vue';
import { lineasPorDescargar } from '../composables/mercaderia-de-anulacion';
import type { Venta } from '../servicios/ventas.api';

/** Lo del inventario que no va en el comprobante del cliente: lo que falta descargar y lo que se advirtió al anular. */
const props = defineProps<{ venta: Venta }>();
const pendientes = computed(() => lineasPorDescargar(props.venta));
const caja = 'rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100';
</script>

<template>
  <div
    v-if="pendientes.length || venta.avisos?.length || venta.soloQuedaElXml"
    class="space-y-2 print:hidden"
    role="status"
  >
    <XmlDeLaFactura v-if="venta.soloQuedaElXml" :venta-id="venta.id" :clase="caja" />
    <p v-if="pendientes.length" :class="caja">
      Queda por descargar del inventario: {{ pendientes.map((linea) => linea.descripcion).join(', ') }}.
    </p>
    <p v-for="aviso in venta.avisos" :key="aviso" :class="caja">{{ aviso }}</p>
  </div>
</template>
