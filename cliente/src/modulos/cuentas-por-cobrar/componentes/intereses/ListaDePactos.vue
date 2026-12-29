<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { textoDeLaTasa } from '../../composables/intereses/edicion-de-intereses';
import type { PactoDeInteres } from '../../servicios/tipos-de-intereses';

/** Los acuerdos firmados del cliente; `maxima` avisa si la referencia bajó y un pacto quedó por encima. */
defineProps<{ pactos: PactoDeInteres[]; puedeTerminar: boolean; maxima: number | null }>();
const emit = defineEmits<{ ver: [id: string]; terminar: [pacto: PactoDeInteres] }>();
</script>

<template>
  <p v-if="pactos.length === 0" class="text-sm text-tierra-600 dark:text-tierra-300">
    Sin pacto firmado no se calcula interés a este cliente.
  </p>
  <ul v-else class="grid gap-3 lg:grid-cols-2">
    <li v-for="pacto in pactos" :key="pacto.id">
      <TarjetaBase class="space-y-2 text-sm">
        <p class="font-semibold">Interés por mora: {{ textoDeLaTasa(pacto.tasaAnual) }}, simple</p>
        <p>
          Solo sobre el capital vencido. Para ventas desde el {{ formatearFecha(pacto.desde) }}
          {{ pacto.hasta ? `hasta el ${formatearFecha(pacto.hasta)}` : '(vigente)' }}. Días de gracia:
          {{ pacto.diasDeGracia }}.
        </p>
        <p v-if="!pacto.hasta && maxima !== null && pacto.tasaAnual > maxima" class="font-medium text-red-700">
          La tasa de referencia bajó y este pacto pasa del máximo: revíselo con su abogado.
        </p>
        <div class="flex flex-wrap gap-2">
          <BotonBase variante="secundario" @click="emit('ver', pacto.id)">Ver documento firmado</BotonBase>
          <BotonBase v-if="puedeTerminar && !pacto.hasta" variante="fantasma" @click="emit('terminar', pacto)">
            Terminar el pacto
          </BotonBase>
        </div>
      </TarjetaBase>
    </li>
  </ul>
</template>
