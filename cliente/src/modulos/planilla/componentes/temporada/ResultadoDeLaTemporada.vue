<script setup lang="ts">
import { CircleCheck, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { textoDeAvisoDeRecibo } from '../../composables/planillas/avisos-de-recibo';

/** Lo que pasó al terminar el lote: cuántas relaciones se cerraron, los avisos por persona y el siguiente paso. */
defineProps<{
  terminadas: number;
  yaTerminadas: number;
  avisos: { codigo: string; nombres: string[] }[];
  puedeLiquidar: boolean;
}>();
const emit = defineEmits<{ liquidar: [] }>();
</script>

<template>
  <section
    class="space-y-3 rounded-2xl bg-campo-50 p-4 ring-1 ring-campo-200 dark:bg-campo-900/20 dark:ring-campo-800"
    aria-labelledby="titulo-resultado"
  >
    <h2 id="titulo-resultado" class="flex items-center gap-2 text-base font-semibold">
      <CircleCheck class="size-5 shrink-0 text-campo-700" aria-hidden="true" />
      {{ terminadas === 1 ? 'Se terminó 1 relación' : `Se terminaron ${terminadas} relaciones` }}
    </h2>
    <p v-if="yaTerminadas" class="text-sm">
      {{ yaTerminadas === 1 ? '1 persona ya estaba terminada' : `${yaTerminadas} personas ya estaban terminadas` }}: no
      se tocó.
    </p>
    <ul v-if="avisos.length" class="space-y-2 text-sm" aria-label="Avisos por revisar">
      <li v-for="aviso in avisos" :key="aviso.codigo" class="flex gap-2">
        <TriangleAlert class="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>
          <strong>{{ aviso.nombres.join(', ') }}.</strong> {{ textoDeAvisoDeRecibo(aviso.codigo) }}
        </span>
      </li>
    </ul>
    <p class="text-sm">
      Siguiente paso: liquide sus prestaciones en una planilla de finiquito (rango por su último día de trabajo).
    </p>
    <BotonBase v-if="puedeLiquidar" @click="emit('liquidar')">Ir a las planillas</BotonBase>
  </section>
</template>
