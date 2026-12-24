<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DocumentoPorCobrar } from '../servicios/tipos';

/** En la ficha de lo devuelto: de qué cheque rechazado nació, con su recibo y su devolución. */
defineProps<{ documento: DocumentoPorCobrar }>();
const enlace =
  'rounded font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300';
</script>

<template>
  <p v-if="documento.loDevuelto" class="text-sm" role="note">
    Nació del rechazo del cheque {{ documento.loDevuelto.cheque }} (recibo {{ documento.loDevuelto.recibo }}): se había
    devuelto {{ formatearMonto(documento.total) }}.
    <span v-permiso="'cuentas-por-cobrar.cobros.ver'" class="mt-1 flex flex-wrap gap-x-4 gap-y-1">
      <RouterLink
        :to="{ name: 'cuentas-por-cobrar.cobros.ficha', params: { id: documento.loDevuelto.cobroId } }"
        :class="enlace"
      >
        Ver el recibo {{ documento.loDevuelto.recibo }}
      </RouterLink>
      <RouterLink
        :to="{ name: 'cuentas-por-cobrar.devoluciones.ficha', params: { id: documento.loDevuelto.devolucionId } }"
        :class="enlace"
      >
        Ver la devolución
      </RouterLink>
    </span>
  </p>
</template>
