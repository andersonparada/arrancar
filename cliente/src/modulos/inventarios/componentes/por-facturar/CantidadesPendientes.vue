<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { RenglonPendiente } from '../../composables/por-facturar/edicion-de-cierres';

/** Cuánto de cada producto pendiente; lo que se deja vacío no se toca. */
defineProps<{ errores: Record<string, string> }>();
const renglones = defineModel<RenglonPendiente[]>({ required: true });
</script>

<template>
  <div class="space-y-3">
    <p v-if="errores.renglones" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.renglones }}</p>
    <CampoTexto
      v-for="renglon in renglones"
      :key="renglon.movimientoId"
      v-model="renglon.cantidad"
      :etiqueta="`${renglon.articuloNombre}: cuánto (${renglon.unidadNombre})`"
      :ayuda="`Quedan ${formatearCantidadDeInventario(renglon.pendiente)} ${renglon.unidadNombre} sin factura.`"
      modo-de-entrada="decimal"
      :error="errores[renglon.movimientoId]"
    />
  </div>
</template>
