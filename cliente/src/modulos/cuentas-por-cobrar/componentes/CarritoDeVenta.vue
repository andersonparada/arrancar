<script setup lang="ts">
import { ShoppingCart, Trash } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { textoDelTotal, type LineaDelCarrito, type TotalesDelCarrito } from '../composables/edicion-de-venta';
import type { CambioDeLotes } from '../composables/lotes-de-la-linea';
import type { DetalleDeLinea } from '../composables/lotes-en-pantalla';
import type { OfertaPorMonto } from '../composables/venta-por-monto';
import FilaDelCarrito from './FilaDelCarrito.vue';

/** La venta en curso: sus líneas, el total y el botón grande de cobrar. Si algo está mal, dice qué corregir. */
defineProps<{
  lineas: LineaDelCarrito[];
  detalles: Record<string, DetalleDeLinea>;
  totales: TotalesDelCarrito;
  problema: string | null;
  puedeCobrar: boolean;
  porMonto: ReadonlyMap<string, OfertaPorMonto>;
}>();
defineEmits<{
  sumar: [productoId: string, delta: number];
  cantidad: [productoId: string, texto: string];
  precio: [productoId: string, texto: string];
  descuento: [productoId: string];
  quitar: [productoId: string];
  monto: [productoId: string];
  lotes: [productoId: string, parte: string, cambio: CambioDeLotes];
  vaciar: [];
  cobrar: [];
}>();

const enMonto = (centavos: number) => formatearMonto(centavosATexto(centavos));
const conDescuento = ({ descuento, porRevisar }: TotalesDelCarrito) => !porRevisar && descuento > 0;
</script>

<template>
  <section aria-label="Venta en curso" class="space-y-3">
    <EstadoVacio
      v-if="lineas.length === 0"
      :icono="ShoppingCart"
      titulo="La venta está vacía"
      descripcion="Toque un producto para sumarlo. Con la cámara también puede escanear su código."
    />
    <template v-else>
      <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
        <FilaDelCarrito
          v-for="linea in lineas"
          :key="linea.productoId"
          :linea="linea"
          :detalle="detalles[linea.productoId]"
          :admite-monto="porMonto.has(linea.productoId)"
          @monto="$emit('monto', linea.productoId)"
          @lotes="(parte, cambio) => $emit('lotes', linea.productoId, parte, cambio)"
          @sumar="$emit('sumar', linea.productoId, $event)"
          @cantidad="$emit('cantidad', linea.productoId, $event)"
          @precio="$emit('precio', linea.productoId, $event)"
          @descuento="$emit('descuento', linea.productoId)"
          @quitar="$emit('quitar', linea.productoId)"
        />
      </ul>
      <dl class="space-y-1 border-t border-tierra-200 pt-3 text-sm dark:border-tierra-700">
        <div v-if="conDescuento(totales)" class="flex justify-between text-tierra-600 dark:text-tierra-300">
          <dt>Subtotal</dt>
          <dd class="tabular-nums">{{ enMonto(totales.subtotal) }}</dd>
        </div>
        <div v-if="conDescuento(totales)" class="flex justify-between text-tierra-600 dark:text-tierra-300">
          <dt>Descuento</dt>
          <dd class="tabular-nums">-{{ enMonto(totales.descuento) }}</dd>
        </div>
        <div class="flex items-baseline justify-between text-xl font-bold">
          <dt>Total</dt>
          <dd class="tabular-nums" aria-live="polite">{{ textoDelTotal(totales, enMonto) }}</dd>
        </div>
      </dl>
      <p v-if="problema" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ problema }}</p>
      <BotonBase class="w-full py-4 text-base" :deshabilitado="!puedeCobrar || !!problema" @click="$emit('cobrar')">
        {{ totales.porRevisar ? 'Cobrar' : `Cobrar ${enMonto(totales.total)}` }}
      </BotonBase>
      <BotonBase class="w-full" variante="fantasma" :icono="Trash" @click="$emit('vaciar')">Vaciar la venta</BotonBase>
    </template>
  </section>
</template>
