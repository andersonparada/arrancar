<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { CAUSAS_DE_MERMA, type CausasPorIngrediente } from '../../composables/causas-por-ingrediente';
import type { IngredienteAlMomento } from '../../servicios/tipos-de-mercaderia';

/** Cuando lo perdido no se perdió todo por lo mismo: la fresa es perecedera y el vaso no. Plegado: casi nunca hace falta. */
defineProps<{ ingredientes: IngredienteAlMomento[] }>();
const porIngrediente = defineModel<CausasPorIngrediente>({ required: true });
const opciones = [{ valor: null, texto: 'La misma de arriba' }, ...CAUSAS_DE_MERMA];
</script>

<template>
  <details class="rounded-lg px-3 py-2 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <summary class="min-h-8 cursor-pointer text-sm font-medium">¿Algún ingrediente se perdió por otra causa?</summary>
    <div class="mt-2 grid gap-3 sm:grid-cols-2">
      <CampoSelector
        v-for="ingrediente in ingredientes"
        :key="ingrediente.articuloId"
        :model-value="porIngrediente[ingrediente.articuloId] ?? null"
        :etiqueta="ingrediente.nombre"
        :opciones="opciones"
        @update:model-value="porIngrediente = { ...porIngrediente, [ingrediente.articuloId]: $event ?? null }"
      />
    </div>
  </details>
</template>
