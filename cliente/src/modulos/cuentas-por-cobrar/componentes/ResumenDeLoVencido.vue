<script setup lang="ts">
import { formatearCantidadDeInventario, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { VistaDeLotesVencidos } from '../servicios/lotes-vencidos.api';

/** Los lotes vencidos que saldrían, con su cantidad, el monto, el cliente y quién lo pide, como los calculó el servidor. */
defineProps<{ vista: VistaDeLotesVencidos }>();
</script>

<template>
  <div class="space-y-2 rounded-lg bg-tierra-50 p-3 text-sm dark:bg-tierra-800">
    <ul class="space-y-1">
      <li v-for="lote in vista.lotes" :key="`${lote.producto}-${lote.codigo}`" class="break-words">
        <strong>{{ lote.producto }}</strong> · lote {{ lote.codigo }}, vencido el
        {{ formatearFecha(lote.fechaDeVencimiento) }} · {{ formatearCantidadDeInventario(lote.cantidad, lote.unidad) }}
      </li>
    </ul>
    <p>
      Monto: <strong class="tabular-nums">{{ formatearMonto(vista.monto) }}</strong> · Cliente: {{ vista.cliente }}
    </p>
    <p class="break-words">Lo pide: {{ vista.solicitante }}</p>
  </div>
</template>
