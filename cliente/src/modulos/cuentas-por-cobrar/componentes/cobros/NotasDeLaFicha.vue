<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { hayMonto, motivoDeNoAnular } from '../../composables/saldos/reglas-de-saldos';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';

/** Bajo los datos del cobro: el depósito que lo llevó, por qué no se anula y el saldo que quedó a favor. */
defineProps<{ cobro: CobroConDetalle; deposito: { id: string } | null; puedeAnular: boolean }>();
</script>

<template>
  <RouterLink
    v-if="deposito"
    class="inline-block text-sm font-medium text-campo-700 underline dark:text-campo-300"
    :to="{ name: 'cuentas-por-cobrar.depositos-de-efectivo.ficha', params: { id: deposito.id } }"
  >
    Ver el depósito y sus recibos
  </RouterLink>
  <p
    v-if="!cobro.ventaId && puedeAnular && motivoDeNoAnular(cobro)"
    class="text-sm text-tierra-600 dark:text-tierra-300"
  >
    {{ motivoDeNoAnular(cobro) }}
  </p>
  <RouterLink
    v-if="cobro.estado === 'vigente' && hayMonto(cobro.saldoAFavor)"
    class="block text-sm font-medium text-campo-700 underline dark:text-campo-300"
    :to="{ name: 'cuentas-por-cobrar.saldos-a-favor', query: { clienteId: cobro.clienteId } }"
  >
    Aplicar o devolver el saldo a favor del cliente
  </RouterLink>
</template>
