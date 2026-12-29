<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { LineaEnFactura } from '../../composables/venta-con-factura/edicion-de-factura';
import type { OpcionesDelRenglon } from '../../composables/venta-con-factura/opciones-de-factura';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { CambioDeLotes } from '../../composables/lotes-de-la-linea';
import type { DetalleDeLinea } from '../../composables/lotes-en-pantalla';
import LotesDeLaParte from '../lotes/LotesDeLaParte.vue';

/** Un renglón de la factura: producto, lote si lleva, cantidad, precio y descuento. */
defineProps<{
  numero: number;
  productos: { valor: string; texto: string }[];
  detalle: DetalleDeLinea | undefined;
  /** Lo que se elige de algo que se hace al momento; nulo si no pregunta nada. */
  eleccion?: OpcionesDelRenglon | null | undefined;
  totalEnCentavos: number;
  sePuedeQuitar: boolean;
  errores?: Record<string, string>;
}>();
const linea = defineModel<LineaEnFactura>({ required: true });
const emit = defineEmits<{
  producto: [productoId: string | null];
  quitar: [];
  elegir: [];
  lotes: [productoId: string, cambio: CambioDeLotes];
}>();
const cambiar = (cambio: Partial<LineaEnFactura>) => (linea.value = { ...linea.value, ...cambio });
</script>

<template>
  <fieldset class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <legend class="px-1 text-sm font-medium">Renglón {{ numero }}</legend>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div class="col-span-2">
        <CampoSelector
          :model-value="linea.productoId"
          etiqueta="Producto"
          :error="errores?.productoId"
          :opciones="productos"
          texto-vacio="Elija el producto"
          requerido
          @update:model-value="emit('producto', $event ?? null)"
        />
      </div>
      <CampoTexto
        :model-value="linea.cantidad"
        etiqueta="Cantidad"
        :error="errores?.cantidad"
        modo-de-entrada="decimal"
        requerido
        @update:model-value="cambiar({ cantidad: $event ?? '' })"
      />
      <CampoTexto
        :model-value="linea.precio"
        etiqueta="Precio unitario (Q)"
        :error="errores?.precioUnitario"
        modo-de-entrada="decimal"
        :revisar="errorDeMonto"
        requerido
        @update:model-value="cambiar({ precio: $event ?? '' })"
      />
      <CampoTexto
        :model-value="linea.descuento"
        etiqueta="Descuento (Q)"
        :error="errores?.['descuento.valor']"
        modo-de-entrada="decimal"
        :revisar="errorDeMonto"
        @update:model-value="cambiar({ descuento: $event ?? '' })"
      />
      <div class="flex items-end justify-between gap-2">
        <p class="pb-2 text-sm">
          <span class="block text-xs text-tierra-600 dark:text-tierra-300">Importe</span>
          <strong class="tabular-nums">{{ formatearMonto(centavosATexto(totalEnCentavos)) }}</strong>
        </p>
        <button
          v-if="sePuedeQuitar"
          type="button"
          class="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-tierra-100 dark:hover:bg-tierra-800"
          :aria-label="`Quitar el renglón ${numero}`"
          @click="emit('quitar')"
        >
          <Trash2 class="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div v-if="eleccion" class="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <BotonBase variante="secundario" :deshabilitado="eleccion.sinCantidad" @click="emit('elegir')">
        Elegir lo que lleva
      </BotonBase>
      <span v-if="eleccion.sinCantidad">Escriba primero la cantidad.</span>
      <span v-else-if="eleccion.falta" role="status" class="text-amber-800 dark:text-amber-300">Falta elegir.</span>
      <span v-for="texto in eleccion.resumen" :key="texto" class="min-w-0 break-words">{{ texto }}</span>
    </div>
    <LotesDeLaParte
      v-for="parte in detalle?.partes"
      :key="parte.productoId"
      class="mt-3"
      :parte="parte"
      @cambio="emit('lotes', parte.productoId, $event)"
    />
    <p v-if="detalle?.aviso" role="status" class="mt-2 text-sm text-amber-800 dark:text-amber-300">
      {{ detalle.aviso }}
    </p>
  </fieldset>
</template>
