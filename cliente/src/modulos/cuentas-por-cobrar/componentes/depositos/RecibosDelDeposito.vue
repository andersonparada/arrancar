<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ReciboDeDeposito } from '../../servicios/tipos-de-depositos';

/** Los recibos que cubrió el depósito, cada uno con su enlace; se conservan aunque el depósito se anule. */
defineProps<{ recibos: ReciboDeDeposito[] }>();
</script>

<template>
  <section class="space-y-2">
    <h2 class="font-semibold">Recibos que cubrió</h2>
    <p v-if="recibos.length === 0" class="text-sm text-tierra-600 dark:text-tierra-300">
      Este depósito no tiene recibos ligados.
    </p>
    <ul
      v-else
      class="divide-y divide-tierra-200 rounded-xl ring-1 ring-tierra-200 dark:divide-tierra-700 dark:ring-tierra-700"
    >
      <li v-for="recibo in recibos" :key="recibo.cobroId" class="p-3 text-sm">
        <RouterLink
          class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
          :to="{ name: 'cuentas-por-cobrar.cobros.ficha', params: { id: recibo.cobroId } }"
        >
          <span class="min-w-0 break-words">
            <span class="font-medium">Recibo {{ recibo.numeroImpreso ?? 'sin número' }}</span>
            · {{ recibo.clienteNombre }} · {{ formatearFecha(recibo.fecha) }}
          </span>
          <strong>{{ formatearMonto(recibo.monto) }}</strong>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
