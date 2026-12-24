<script setup lang="ts">
import { errorDeCantidad } from '@/modulos/core/utilidades/cifra-escrita';
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { Minus, Percent, Plus, Trash2 } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { descuentoDeLinea, lineaPorRevisar, totalDeLinea, type LineaDelCarrito } from '../composables/edicion-de-venta';
import type { DetalleDeLinea } from '../composables/lineas-contra-existencia';

/** Una línea del carrito: cantidad con + y −, también escrita (para libras o litros), descuento y quitar. */
defineProps<{ linea: LineaDelCarrito; detalle?: DetalleDeLinea }>();
defineEmits<{
  sumar: [delta: number];
  cantidad: [texto: string];
  descuento: [];
  quitar: [];
  lote: [loteId: string | null];
}>();

const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const botonDeCantidad =
  'flex size-11 items-center justify-center rounded-lg bg-tierra-100 hover:bg-tierra-200 dark:bg-tierra-800 dark:hover:bg-tierra-700';
</script>

<template>
  <li class="space-y-2 py-3">
    <div class="flex items-start justify-between gap-2">
      <p class="min-w-0 break-words font-medium">{{ linea.nombre }}</p>
      <p class="shrink-0 font-semibold tabular-nums">
        {{ lineaPorRevisar(linea) ? 'Por revisar' : enMonto(totalDeLinea(linea)) }}
      </p>
    </div>
    <p class="text-xs text-tierra-600 dark:text-tierra-300">
      {{ enMonto(linea.precioEnCentavos) }} cada uno
      <span
        v-if="!lineaPorRevisar(linea) && descuentoDeLinea(linea) > 0"
        class="font-medium text-campo-800 dark:text-campo-300"
      >
        · descuento {{ enMonto(descuentoDeLinea(linea)) }}
      </span>
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        :class="botonDeCantidad"
        :aria-label="`Una unidad menos de ${linea.nombre}`"
        @click="$emit('sumar', -1)"
      >
        <Minus class="size-5" aria-hidden="true" />
      </button>
      <CasillaDeNumero
        :valor="linea.cantidad"
        :etiqueta="`Cantidad de ${linea.nombre}`"
        :revisar="errorDeCantidad"
        class="h-11 w-20 rounded-lg border-0 bg-white text-center text-base tabular-nums ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 dark:bg-tierra-800 dark:ring-tierra-700"
        @cambiar="$emit('cantidad', $event)"
      />
      <button
        type="button"
        :class="botonDeCantidad"
        :aria-label="`Una unidad más de ${linea.nombre}`"
        @click="$emit('sumar', 1)"
      >
        <Plus class="size-5" aria-hidden="true" />
      </button>
      <span class="flex-1" />
      <button
        type="button"
        :class="botonDeCantidad"
        :aria-label="`Descuento de ${linea.nombre}`"
        @click="$emit('descuento')"
      >
        <Percent class="size-5" aria-hidden="true" />
      </button>
      <button type="button" :class="botonDeCantidad" :aria-label="`Quitar ${linea.nombre}`" @click="$emit('quitar')">
        <Trash2 class="size-5" aria-hidden="true" />
      </button>
    </div>
    <CampoSelector
      v-if="detalle?.lotes"
      :model-value="linea.loteId ?? null"
      :etiqueta="`Lote de ${linea.nombre}`"
      :opciones="detalle.lotes"
      requerido
      @update:model-value="$emit('lote', $event ?? null)"
    />
    <p v-if="detalle?.aviso" role="status" class="text-sm text-amber-800 dark:text-amber-300">{{ detalle.aviso }}</p>
  </li>
</template>
