<script setup lang="ts">
import { SlidersHorizontal } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { AFECTACIONES } from '../../composables/conceptos/ajuste-de-afectaciones';
import type { Concepto } from '../../servicios/conceptos.api';

/** Lo que el concepto afecta (lo da su naturaleza) y, con permiso, el botón para ajustarlo con motivo. */
defineProps<{ concepto: Concepto }>();
const emit = defineEmits<{ ajustar: [] }>();
</script>

<template>
  <TarjetaBase class="space-y-3" aria-labelledby="titulo-afectaciones">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <h2 id="titulo-afectaciones" class="text-base font-semibold">Qué afecta este concepto</h2>
        <InsigniaBase v-if="concepto.afectacionesAjustadas" tono="trigo">Ajustado a mano</InsigniaBase>
      </div>
      <BotonBase
        v-if="concepto.claveDeSistema === null"
        v-permiso="'planilla.conceptos.ajustar-afectaciones'"
        variante="secundario"
        pequeno
        :icono="SlidersHorizontal"
        @click="emit('ajustar')"
      >
        Ajustar
      </BotonBase>
    </div>

    <p class="text-sm text-tierra-600 dark:text-tierra-300">
      Lo da la naturaleza del concepto, salvo que se haya ajustado a mano.
    </p>
    <ul class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      <li v-for="afectacion in AFECTACIONES" :key="afectacion.clave" class="flex items-center justify-between gap-3">
        <span>{{ afectacion.etiqueta }}</span>
        <span
          class="font-medium"
          :class="concepto[afectacion.clave] ? 'text-campo-700 dark:text-campo-300' : 'text-tierra-500'"
        >
          {{ concepto[afectacion.clave] ? 'Sí' : 'No' }}
        </span>
      </li>
    </ul>

    <p v-if="concepto.motivoDeAjuste" class="text-sm">
      <span class="font-medium">Motivo del ajuste:</span> {{ concepto.motivoDeAjuste }}
    </p>
    <ul v-if="concepto.advertencias.length" class="space-y-2" aria-label="Avisos del concepto">
      <li
        v-for="advertencia in concepto.advertencias"
        :key="advertencia"
        class="rounded-lg bg-trigo-300/30 p-3 text-sm text-tierra-900 dark:bg-trigo-500/20 dark:text-tierra-100"
      >
        {{ advertencia }}
      </li>
    </ul>
  </TarjetaBase>
</template>
