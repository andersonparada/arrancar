<script setup lang="ts">
import { computed } from 'vue';
import { TriangleAlert } from 'lucide-vue-next';
import DatosDelRegistro from '@/modulos/core/componentes/DatosDelRegistro.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { avisoDePendiente, detallesDeCostos, detallesDeLote } from '../../composables/lotes/detalles-de-lote';
import { diferenciaDe, ESTADOS_DE_PERDIDA, textoDeUso, usosDe } from '../../composables/lotes/textos-de-lote';
import type { Lote } from '../../servicios/lotes.api';
import ResultadoDelLote from './varios/ResultadoDelLote.vue';

/** La ficha de un lote: qué se usó, qué salió, lo perdido y, con permiso, lo que costó. */
const props = defineProps<{ lote: Lote }>();
const usos = computed(() => usosDe(props.lote.consumos));
</script>

<template>
  <div class="space-y-4">
    <p v-if="lote.perdidaRechazada && lote.estado !== 'anulada'" class="flex gap-2 text-sm" role="alert">
      <TriangleAlert class="size-4 shrink-0 text-trigo-500" aria-hidden="true" />
      Pérdida rechazada: lo perdido volvió a contar como existente. Si de verdad se perdió, anule el lote y anótelo de
      nuevo.
    </p>
    <ResultadoDelLote v-if="lote.rinde === 'varios'" :lote="lote" />
    <DatosDelRegistro :detalles="detallesDeLote(lote)" />
    <TarjetaBase>
      <h2 class="mb-2 font-semibold">Lo que se usó</h2>
      <ul class="divide-y divide-tierra-100 dark:divide-tierra-700">
        <li v-for="uso in usos" :key="uso.articuloId" class="py-2 text-sm">
          <div class="flex flex-wrap justify-between gap-x-3">
            <span class="font-medium break-words">{{ uso.nombre }}</span>
            <span>{{ textoDeUso(uso) }}</span>
          </div>
          <p v-if="diferenciaDe(uso)" class="text-tierra-600 dark:text-tierra-300">{{ diferenciaDe(uso) }}</p>
        </li>
      </ul>
    </TarjetaBase>
    <TarjetaBase v-if="lote.perdidas.length">
      <h2 class="mb-2 font-semibold">Pérdidas</h2>
      <p v-for="perdida in lote.perdidas" :key="perdida.ajusteId" class="text-sm">
        N.º {{ perdida.numero }}: {{ ESTADOS_DE_PERDIDA[perdida.estado] }}
      </p>
    </TarjetaBase>
    <template v-if="lote.costos">
      <h2 class="font-semibold">Lo que costó</h2>
      <DatosDelRegistro :detalles="detallesDeCostos(lote.costos, lote.rinde === 'varios')" />
      <p v-if="avisoDePendiente(lote.costos)" class="flex gap-2 text-sm" role="status">
        <TriangleAlert class="size-4 shrink-0 text-trigo-500" aria-hidden="true" />
        {{ avisoDePendiente(lote.costos) }}
      </p>
    </template>
  </div>
</template>
