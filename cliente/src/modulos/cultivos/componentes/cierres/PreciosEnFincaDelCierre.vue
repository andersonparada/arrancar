<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { PrecioDeReferenciaDelCierre } from '../../servicios/cierres.api';

/**
 * Los productos a los que los cortes no copiaron precio usan el del catálogo; aquí se anota el precio en finca
 * (lo que paga el comprador en la finca, no de mayorista) para valorar el cierre. Vacío deja el del catálogo.
 */
defineProps<{ precios: PrecioDeReferenciaDelCierre[]; nombres: Record<string, string> }>();
const anotados = defineModel<Record<string, string>>({ required: true });
</script>

<template>
  <fieldset v-if="precios.length" class="space-y-3">
    <legend class="text-sm font-medium">Precio en finca de los productos</legend>
    <p class="text-sm text-tierra-500">
      Estos productos no tienen precio copiado en sus cosechas: se usa el del catálogo. Si lo conoce, anote el precio en
      finca (lo que paga el comprador en la finca, no de mayorista).
    </p>
    <CampoTexto
      v-for="precio in precios"
      :key="precio.articuloId"
      :model-value="anotados[precio.articuloId] ?? ''"
      :etiqueta="`${nombres[precio.articuloId] ?? 'Producto'}: Q por unidad`"
      modo-de-entrada="decimal"
      :placeholder="precio.precio !== null ? `Catálogo: ${formatearMonto(precio.precio)}` : 'Precio en quetzales'"
      @update:model-value="anotados[precio.articuloId] = String($event ?? '')"
    />
  </fieldset>
</template>
