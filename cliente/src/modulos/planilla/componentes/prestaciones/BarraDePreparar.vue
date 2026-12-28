<script setup lang="ts">
import { computed } from 'vue';
import { Calculator } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  planillasSinAprobar,
  porQueNoSePrepara,
  sePuedePreparar,
} from '../../composables/prestaciones/resumen-de-bono';
import type { ResumenDelBono } from '../../servicios/prestaciones.api';

/** El total y el botón principal, siempre a la mano al pie de la pantalla (también en el celular). */
const props = defineProps<{ resumen: ResumenDelBono; total: string | null; puede: boolean }>();
defineEmits<{ preparar: [] }>();
const motivo = computed(() => porQueNoSePrepara(props.resumen));
const sinAprobar = computed(() => planillasSinAprobar(props.resumen).length);
</script>

<template>
  <div class="space-y-2">
    <p v-if="sinAprobar" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
      {{ sinAprobar === 1 ? 'Hay 1 planilla' : `Hay ${sinAprobar} planillas` }} de Bono 14 sin aprobar. Mientras no
      {{ sinAprobar === 1 ? 'la apruebe o la descarte' : 'las apruebe o las descarte' }}, el finiquito de sus personas
      no se puede calcular.
    </p>
    <div
      class="sticky bottom-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-tierra-200 dark:bg-tierra-800 dark:ring-tierra-700"
    >
      <p class="min-w-0 flex-[1_1_12rem] text-sm">
        <span v-if="total !== null" class="block font-semibold">Por pagar: {{ formatearMonto(total) }}</span>
        <span v-if="motivo" class="block text-tierra-600 dark:text-tierra-300">{{ motivo }}</span>
      </p>
      <BotonBase
        v-if="puede"
        class="w-full sm:w-auto"
        :icono="Calculator"
        :deshabilitado="!sePuedePreparar(resumen)"
        @click="$emit('preparar')"
      >
        Preparar planillas
      </BotonBase>
    </div>
  </div>
</template>
