<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import type { TipoDeLaFactura } from '../../composables/venta-con-factura/usar-tipo-de-factura';
import type { TipoDeFactura } from '../../servicios/tipos-de-venta-con-factura';

/** El tipo que trae impreso la factura, con los del régimen de la empresa y lo que se avisa si es otro. */
defineProps<{ tipo: TipoDeLaFactura; elegido: TipoDeFactura | ''; error?: string }>();
</script>

<template>
  <div class="space-y-1">
    <CampoSelector
      :model-value="elegido"
      etiqueta="Tipo de factura"
      :opciones="tipo.opciones"
      texto-vacio="Elija el que dice la factura"
      :error="error"
      requerido
      @update:model-value="tipo.elegir($event ?? '')"
    />
    <p v-if="tipo.aviso" role="status" class="text-sm text-amber-800 dark:text-amber-300">{{ tipo.aviso }}</p>
    <p v-if="tipo.fallo" role="alert" class="text-sm text-red-700 dark:text-red-400">
      No se pudo consultar su régimen.
      <button type="button" class="font-medium underline" @click="tipo.cargar">Reintentar</button>
    </p>
    <button v-if="tipo.puedeVerOtros" type="button" class="text-xs underline" @click="tipo.verOtros">
      La factura dice otro tipo
    </button>
  </div>
</template>
