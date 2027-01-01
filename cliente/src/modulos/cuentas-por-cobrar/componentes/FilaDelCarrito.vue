<script setup lang="ts">
import { errorDeCantidad } from '@/modulos/core/utilidades/cifra-escrita';
import CasillaDeNumero from '@/modulos/core/componentes/CasillaDeNumero.vue';
import { Minus, Percent, Plus, Trash2 } from 'lucide-vue-next';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { descuentoDeLinea, lineaPorRevisar, totalDeLinea, type LineaDelCarrito } from '../composables/edicion-de-venta';
import type { CambioDeLotes } from '../composables/lotes-de-la-linea';
import { resumenDePreparados } from '../composables/opciones-de-venta';
import { LOTES_AL_ENTREGAR, type DetalleDeLinea } from '../composables/lotes-en-pantalla';
import { precioDistinto, seleccionarTodo } from '../composables/precio-escrito';
import PrecioDeLaFila from './PrecioDeLaFila.vue';
import LotesDeLaParte from './lotes/LotesDeLaParte.vue';

/** Una línea del carrito: cantidad con + y −, también escrita (para libras o litros), descuento y quitar. */
defineProps<{ linea: LineaDelCarrito; detalle?: DetalleDeLinea; admiteMonto?: boolean }>();
defineEmits<{
  sumar: [delta: number];
  cantidad: [texto: string];
  precio: [texto: string];
  descuento: [];
  quitar: [];
  monto: [];
  lotes: [productoId: string, cambio: CambioDeLotes];
}>();

const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const botonDeCantidad =
  'flex size-11 items-center justify-center rounded-lg disabled:opacity-40 bg-tierra-100 hover:bg-tierra-200 dark:bg-tierra-800 dark:hover:bg-tierra-700';
</script>

<template>
  <li class="space-y-2 py-3">
    <div class="flex items-start justify-between gap-2">
      <p class="min-w-0 break-words font-medium">{{ linea.nombre }}</p>
      <p class="shrink-0 font-semibold tabular-nums">
        {{ lineaPorRevisar(linea) ? 'Por revisar' : enMonto(totalDeLinea(linea)) }}
      </p>
    </div>
    <div class="text-xs text-tierra-600 dark:text-tierra-300">
      <PrecioDeLaFila :linea="linea" :detalle="detalle" @precio="$emit('precio', $event)" />
      <span
        v-if="!lineaPorRevisar(linea) && descuentoDeLinea(linea) > 0"
        class="font-medium text-campo-800 dark:text-campo-300"
      >
        Descuento {{ enMonto(descuentoDeLinea(linea)) }}
      </span>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        :class="botonDeCantidad"
        :aria-label="`Una unidad menos de ${linea.nombre}`"
        @click="$emit('sumar', -1)"
      >
        <Minus class="size-5" aria-hidden="true" />
      </button>
      <p v-if="linea.preparados" class="w-12 text-center text-base tabular-nums">{{ linea.cantidad }}</p>
      <CasillaDeNumero
        v-else
        :valor="linea.cantidad"
        :etiqueta="`Cantidad de ${linea.nombre}`"
        :revisar="errorDeCantidad"
        class="h-11 w-20 rounded-lg border-0 bg-white text-center text-base tabular-nums ring-1 ring-tierra-200 focus:ring-2 focus:ring-campo-500 dark:bg-tierra-800 dark:ring-tierra-700"
        @focus="seleccionarTodo"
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
        :disabled="!linea.descuento && precioDistinto(linea) !== null"
        :aria-label="`Descuento de ${linea.nombre}`"
        @click="$emit('descuento')"
      >
        <Percent class="size-5" aria-hidden="true" />
      </button>
      <button type="button" :class="botonDeCantidad" :aria-label="`Quitar ${linea.nombre}`" @click="$emit('quitar')">
        <Trash2 class="size-5" aria-hidden="true" />
      </button>
    </div>
    <button
      v-if="admiteMonto"
      type="button"
      class="flex min-h-11 items-center text-sm font-medium text-campo-800 underline underline-offset-2 dark:text-campo-300"
      :aria-label="`Vender ${linea.nombre} por monto`"
      @click="$emit('monto')"
    >
      {{
        linea.montoEnCentavos === undefined
          ? 'Vender por monto'
          : `Por monto: ${enMonto(totalDeLinea(linea))} · Cambiar`
      }}
    </button>
    <ul v-if="linea.preparados" class="text-sm text-tierra-700 dark:text-tierra-200">
      <li v-for="texto in resumenDePreparados(linea.preparados)" :key="texto" class="break-words">{{ texto }}</li>
    </ul>
    <LotesDeLaParte
      v-for="parte in detalle?.partes"
      :key="parte.productoId"
      :parte="parte"
      @cambio="$emit('lotes', parte.productoId, $event)"
    />
    <p v-if="detalle?.lotesAlEntregar" class="text-sm text-tierra-600 dark:text-tierra-300">{{ LOTES_AL_ENTREGAR }}</p>
    <p v-if="detalle?.aviso" role="status" class="text-sm text-amber-800 dark:text-amber-300">{{ detalle.aviso }}</p>
  </li>
</template>
