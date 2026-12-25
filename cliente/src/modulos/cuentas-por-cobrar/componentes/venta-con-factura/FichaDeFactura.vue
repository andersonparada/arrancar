<script setup lang="ts">
import { computed } from 'vue';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidadDeInventario, formatearMonto } from '@/modulos/core/utilidades/formato';
import { detallesDeLaFactura } from '../../composables/venta-con-factura/detalles-de-factura';
import type { Venta } from '../../servicios/ventas.api';

/** Lo registrado de una factura hecha en otro sistema: sus datos, sus renglones y cómo se pagó. */
const props = defineProps<{ venta: Venta }>();
const detalles = computed(() => detallesDeLaFactura(props.venta));
</script>

<template>
  <div class="space-y-4">
    <InsigniaBase v-if="venta.estado === 'anulada'" tono="rojo">ANULADA</InsigniaBase>
    <DatosDelRegistro :detalles="detalles" />
    <TarjetaBase>
      <h2 class="mb-2 font-semibold">Renglones ({{ venta.lineas.length }})</h2>
      <ul class="divide-y divide-tierra-100 text-sm dark:divide-tierra-700">
        <li v-for="linea in venta.lineas" :key="linea.id" class="flex justify-between gap-3 py-2">
          <span class="min-w-0 break-words">
            {{ linea.descripcion }}
            <span class="block text-xs text-tierra-600 dark:text-tierra-300">
              {{ formatearCantidadDeInventario(linea.cantidad) }} x {{ formatearMonto(linea.precioUnitario) }}
              <template v-if="Number(linea.descuento) > 0"> · descuento {{ formatearMonto(linea.descuento) }}</template>
            </span>
          </span>
          <strong class="shrink-0 tabular-nums">{{ formatearMonto(linea.total) }}</strong>
        </li>
      </ul>
    </TarjetaBase>
    <TarjetaBase v-if="venta.pagos.length">
      <h2 class="mb-2 font-semibold">Lo cobrado al registrar</h2>
      <ul class="space-y-1 text-sm">
        <li v-for="pago in venta.pagos" :key="pago.id" class="flex justify-between gap-3">
          <span class="min-w-0 break-words">
            {{ pago.medio }}<template v-if="pago.referencia"> ({{ pago.referencia }})</template>
          </span>
          <span class="shrink-0 tabular-nums">{{ formatearMonto(pago.monto) }}</span>
        </li>
      </ul>
    </TarjetaBase>
  </div>
</template>
