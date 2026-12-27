<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeCantidad } from '@/modulos/core/utilidades/cifra-escrita';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import { lotesConSaldo } from '../../composables/devoluciones-de-venta/cuentas-de-devolucion';
import type { LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';

/** La línea salió de varios lotes: cuánto vuelve de cada uno. */
defineProps<{ linea: LineaParaDevolver; errores: Record<string, string> }>();
const lotes = defineModel<Record<string, string>>({ required: true });
const escribir = (movimiento: string, valor: string | null | undefined) => {
  lotes.value = { ...lotes.value, [movimiento]: valor ?? '' };
};
</script>

<template>
  <fieldset class="grid gap-2 sm:grid-cols-2">
    <legend class="mb-1 text-sm">¿Cuánto vuelve de cada lote de {{ linea.descripcion }}?</legend>
    <CampoTexto
      v-for="salida in lotesConSaldo(linea)"
      :key="salida.movimientoDeSalidaId"
      :model-value="lotes[salida.movimientoDeSalidaId] ?? ''"
      :etiqueta="`Lote ${salida.lote ?? 'sin código'} (quedan ${formatearCantidadDeInventario(salida.porDevolver)})`"
      tipo="number"
      paso="any"
      modo-de-entrada="decimal"
      :revisar="errorDeCantidad"
      :error="errores[`lote:${salida.movimientoDeSalidaId}`]"
      @update:model-value="escribir(salida.movimientoDeSalidaId, $event)"
    />
  </fieldset>
</template>
