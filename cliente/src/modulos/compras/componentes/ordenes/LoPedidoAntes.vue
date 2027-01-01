<script setup lang="ts">
import { Plus } from 'lucide-vue-next';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { cantidadDeLinea } from '../../composables/ordenes/detalles-de-orden';
import type { PedidoAnterior } from '../../servicios/ordenes.api';

defineProps<{ pedidos: PedidoAnterior[] }>();
defineEmits<{ agregar: [PedidoAnterior] }>();
</script>

<template>
  <section v-if="pedidos.length" aria-labelledby="lo-pedido-antes">
    <h2 id="lo-pedido-antes" class="text-sm font-medium">Lo que ya le ha pedido (toque para agregarlo)</h2>
    <ul class="mt-2 flex max-h-56 flex-col gap-2 overflow-y-auto p-0.5">
      <li v-for="(pedido, i) in pedidos" :key="i">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-lg bg-white px-3 py-2 text-left ring-1 ring-tierra-200 hover:bg-campo-50 focus-visible:outline-2 focus-visible:outline-campo-500 dark:bg-tierra-800 dark:ring-tierra-700 dark:hover:bg-tierra-700"
          @click="$emit('agregar', pedido)"
        >
          <Plus class="size-4 shrink-0 text-campo-700 dark:text-campo-300" aria-hidden="true" />
          <span class="min-w-0">
            <span class="block text-sm font-medium wrap-break-word">
              {{ cantidadDeLinea(pedido) }} {{ pedido.unidadNombre ? 'de' : '×' }} {{ pedido.descripcion }}
            </span>
            <span class="block text-xs text-tierra-600 dark:text-tierra-300">
              {{ formatearFecha(pedido.fecha) }}
              <template v-if="pedido.precioUnitario">
                · {{ formatearMonto(pedido.precioUnitario, pedido.moneda) }} cada uno
              </template>
            </span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>
