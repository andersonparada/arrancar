<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  cuentasDe,
  NADA_DE_MAS,
  periodoDe,
  SI_YA_SE_ENTREGO,
  YA_PEDIDA,
} from '../../composables/embargos/retenido-de-mas';
import type { usarRetenidoDeMas } from '../../composables/embargos/usar-retenido-de-mas';
import PedirDevolucionDeMas from './PedirDevolucionDeMas.vue';

/** Lo que se le retuvo de más a la persona: lo que ya se puede devolver y lo que está guardado, con su porqué. */
const props = defineProps<{ pantalla: ReturnType<typeof usarRetenidoDeMas> }>();
const { medido, cargando, grupos, guardadas, entregado, pedida } = props.pantalla;
</script>

<template>
  <section class="space-y-3 text-sm" aria-label="Retenido de más">
    <h3 class="font-semibold">Retenido de más</h3>
    <p v-if="!medido" class="text-tierra-500" role="status">{{ cargando ? 'Calculando…' : 'Sin datos.' }}</p>
    <p v-else-if="!medido.lineas.length && !pedida" class="text-tierra-600 dark:text-tierra-300">{{ NADA_DE_MAS }}</p>
    <p v-if="medido && pedida" class="font-medium" role="status">{{ YA_PEDIDA }}</p>
    <template v-else>
      <PedirDevolucionDeMas v-for="grupo in grupos" :key="grupo.causa" :grupo="grupo" :pantalla="pantalla" />
    </template>
    <div v-if="guardadas.length" class="space-y-2 rounded-xl bg-trigo-300/30 p-3 dark:bg-trigo-500/10">
      <h4 class="font-semibold">Guardado: todavía no se puede devolver</h4>
      <ul class="space-y-2">
        <li v-for="linea in guardadas" :key="linea.lineaId">
          <p>{{ periodoDe(linea) }} · {{ formatearMonto(linea.deMas) }}. {{ cuentasDe(linea) }}</p>
          <p class="text-tierra-700 dark:text-tierra-200">{{ linea.porQue }}</p>
        </li>
      </ul>
    </div>
    <div
      v-if="Number(entregado) > 0"
      class="space-y-1 rounded-xl bg-amber-100 p-3 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
      role="note"
    >
      <p class="font-semibold">
        Ya se entregaron {{ formatearMonto(entregado) }} de más: esto el sistema no lo devuelve.
      </p>
      <ol class="list-decimal pl-5">
        <li v-for="paso in SI_YA_SE_ENTREGO" :key="paso">{{ paso }}</li>
      </ol>
    </div>
  </section>
</template>
