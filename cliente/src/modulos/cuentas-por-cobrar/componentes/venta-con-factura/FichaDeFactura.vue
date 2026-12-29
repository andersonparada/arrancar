<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { detallesDeLaFactura } from '../../composables/venta-con-factura/detalles-de-factura';
import type { Venta } from '../../servicios/ventas.api';
import RenglonesDeLaVenta from '../compartido/RenglonesDeLaVenta.vue';

/** Lo registrado de una factura hecha en otro sistema: sus datos, sus renglones y cómo se pagó. */
const props = defineProps<{ venta: Venta }>();
const detalles = computed(() => detallesDeLaFactura(props.venta));
</script>

<template>
  <div class="space-y-4">
    <InsigniaBase v-if="venta.estado === 'anulada'" tono="rojo">ANULADA</InsigniaBase>
    <DatosDelRegistro :detalles="detalles" />
    <RenglonesDeLaVenta :venta="venta" />
  </div>
</template>
