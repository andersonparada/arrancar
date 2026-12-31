<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import { unidadElegida, type RenglonPendiente } from '../../composables/por-facturar/edicion-de-cierres';

/** Cuánto de cada producto pendiente; lo que se deja vacío no se toca. */
defineProps<{ errores: Record<string, string> }>();
const renglones = defineModel<RenglonPendiente[]>({ required: true });

const unidadesDe = (renglon: RenglonPendiente) =>
  renglon.unidades
    .map((u) => ({ valor: u.unidadId, texto: u.unidadNombre }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

const quedan = (renglon: RenglonPendiente) => {
  const { pendiente, unidadNombre } = unidadElegida(renglon);
  return `Quedan ${formatearCantidadDeInventario(pendiente)} ${unidadNombre} sin factura.`;
};
</script>

<template>
  <div class="space-y-3">
    <p v-if="errores.renglones" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.renglones }}</p>
    <div v-for="renglon in renglones" :key="renglon.movimientoId" class="space-y-2">
      <CampoTexto
        v-model="renglon.cantidad"
        :etiqueta="`${renglon.articuloNombre}: cuánto (${unidadElegida(renglon).unidadNombre})`"
        :ayuda="quedan(renglon)"
        modo-de-entrada="decimal"
        :error="errores[renglon.movimientoId]"
      />
      <CampoSelector
        v-if="renglon.unidades.length > 1"
        v-model="renglon.unidadId"
        :etiqueta="`${renglon.articuloNombre}: en qué unidad`"
        :opciones="unidadesDe(renglon)"
      />
    </div>
  </div>
</template>
