<script setup lang="ts">
import { PackageCheck, Printer, Undo2 } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';

/** A dónde se sigue desde una venta: entregar el pedido, devolver o rebajar (`devolver`, su texto) e imprimir sus recibos de pago. */
defineProps<{ ventaId: string; porEntregar: boolean; conRecibos: boolean; devolver?: string | null }>();
const enlace =
  'inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-tierra-200 focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:ring-tierra-700';
</script>

<template>
  <RouterLink
    v-if="porEntregar"
    v-permiso="'cuentas-por-cobrar.ventas.crear'"
    :class="enlace"
    :to="{ name: 'cuentas-por-cobrar.venta.entregar', params: { ventaId } }"
  >
    <PackageCheck class="size-4" aria-hidden="true" />
    Entregar el pedido
  </RouterLink>
  <RouterLink
    v-if="devolver"
    v-permiso="'cuentas-por-cobrar.ventas.devolver'"
    :class="enlace"
    :to="{ name: 'cuentas-por-cobrar.venta.devolver', params: { ventaId } }"
  >
    <Undo2 class="size-4" aria-hidden="true" />
    {{ devolver }}
  </RouterLink>
  <RouterLink v-if="conRecibos" :class="enlace" :to="{ name: 'cuentas-por-cobrar.venta.recibos', params: { ventaId } }">
    <Printer class="size-4" aria-hidden="true" />
    Recibos de pago
  </RouterLink>
</template>
