<script setup lang="ts">
import { RouterLink } from 'vue-router';

/** Dónde se anula el recibo: el de una venta, anulando la venta; el de un pago en la caja, desde sus recibos. */
defineProps<{ cobro: { id: string; forma: string; estado: string; ventaId?: string | null } }>();
const ENLACE = 'font-medium text-campo-700 underline dark:text-campo-300';
</script>

<template>
  <p v-if="cobro.ventaId" class="text-sm text-tierra-600 dark:text-tierra-300">
    Este recibo nació de una venta: se anula anulando la venta.
    <RouterLink :class="ENLACE" :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: cobro.ventaId } }">
      Ver la venta
    </RouterLink>
  </p>
  <RouterLink
    v-else-if="cobro.forma === 'caja'"
    v-permiso="'cuentas-por-cobrar.pagos.recibir'"
    class="inline-block text-sm"
    :class="ENLACE"
    :to="{ name: 'cuentas-por-cobrar.cobro-en-caja.recibos', params: { cobroId: cobro.id } }"
  >
    {{ cobro.estado === 'vigente' ? 'Ver los recibos del pago o anularlo' : 'Ver los recibos del pago' }}
  </RouterLink>
</template>
