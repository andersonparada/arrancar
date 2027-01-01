<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { detallesDeProducto } from '../../../composables/lotes/filas-de-productos';
import { resumenDeAprovechamiento } from '../../../composables/lotes/textos-de-varios';
import type { Lote } from '../../../servicios/lotes.api';
import { CLASES_DE_PRODUCTO } from '../../../textos';

/** Lo aprovechado del lote y cada producto que dio, con su costo si se puede ver. */
const props = defineProps<{ lote: Lote }>();
const resumen = computed(() => resumenDeAprovechamiento(props.lote));
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase v-if="resumen">
      <p class="text-2xl font-semibold">{{ resumen.grande }}</p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ resumen.detalle }}</p>
    </TarjetaBase>
    <p v-if="lote.costos?.sobrantesValenMasQueElLote" class="flex gap-2 text-sm" role="status">
      <TriangleAlert class="size-4 shrink-0 text-trigo-500" aria-hidden="true" />
      Lo de poco valor vale más que lo que costó el lote. Revise el costo o páselo a productos buenos.
    </p>
    <TarjetaBase>
      <h2 class="mb-2 font-semibold">Lo que salió</h2>
      <p v-if="!lote.productos?.length" class="text-sm">Se perdió: no salió nada.</p>
      <ul v-else class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <li v-for="producto in lote.productos" :key="producto.articuloId" class="py-3">
          <p class="font-medium break-words">{{ producto.articuloNombre }}</p>
          <p v-if="producto.clase === 'subproducto'" class="text-xs text-tierra-500">
            {{ CLASES_DE_PRODUCTO.subproducto }}
          </p>
          <dl class="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
            <div v-for="detalle in detallesDeProducto(producto)" :key="detalle.etiqueta" class="min-w-0">
              <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
              <dd class="break-words">{{ detalle.valor }}</dd>
            </div>
          </dl>
        </li>
      </ul>
    </TarjetaBase>
  </div>
</template>
