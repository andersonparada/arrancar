<script setup lang="ts">
import { FileText } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** El camino a la ficha de la venta desde un pedido, donde está «Anular». */
defineProps<{ ventaId: string }>();
const sesion = usarSesion();
</script>

<template>
  <RouterLink
    v-if="sesion.puede('cuentas-por-cobrar.ventas.ver')"
    :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId } }"
    class="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
  >
    <FileText class="size-4" aria-hidden="true" />
    Ver la venta (desde allí se anula)
  </RouterLink>
</template>
