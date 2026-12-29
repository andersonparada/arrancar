<script setup lang="ts">
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Fila } from '../../composables/presupuestos/filas';
import type { Renglon } from '../../servicios/presupuestos.api';

/**
 * Un mes de una línea: en borrador se escribe encima; en un presupuesto en uso se toca para ampliar, reducir o
 * trasladar (si tiene permiso) o solo se lee.
 */
defineProps<{ fila: Fila; mes: string; editable: boolean; cambiable: boolean }>();
const emit = defineEmits<{ escribir: [texto: string]; cambiarRenglon: [renglon: Renglon] }>();
</script>

<template>
  <div class="min-w-0 text-right tabular-nums">
    <CasillaDeNumero
      v-if="editable"
      :valor="fila.celdas[mes]?.monto ?? ''"
      :etiqueta="`${fila.rubroNombre}, ${formatearMes(mes)}`"
      class="w-full rounded-md border-0 bg-white px-2 py-1.5 text-right text-base ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 sm:text-sm dark:bg-tierra-800 dark:ring-tierra-700"
      @cambiar="emit('escribir', $event)"
    />
    <template v-else-if="fila.celdas[mes]">
      <button
        v-if="cambiable"
        type="button"
        class="w-full rounded-md px-2 py-1.5 text-right text-sm underline decoration-dotted underline-offset-4 hover:bg-campo-50 focus-visible:outline-2 focus-visible:outline-campo-500 dark:hover:bg-tierra-700"
        :aria-label="`Cambiar ${fila.rubroNombre}, ${formatearMes(mes)}: ${formatearMonto(fila.celdas[mes]!.montoVigente)}`"
        @click="emit('cambiarRenglon', fila.celdas[mes]!)"
      >
        {{ formatearMonto(fila.celdas[mes]!.montoVigente) }}
      </button>
      <span v-else class="block px-2 py-1.5 text-sm">{{ formatearMonto(fila.celdas[mes]!.montoVigente) }}</span>
      <span
        v-if="fila.celdas[mes]!.montoVigente !== fila.celdas[mes]!.monto"
        class="block px-2 text-xs whitespace-nowrap text-tierra-500"
      >
        era {{ formatearMonto(fila.celdas[mes]!.monto) }}
      </span>
    </template>
    <span v-else class="block px-2 py-1.5 text-sm text-tierra-400">—</span>
  </div>
</template>
