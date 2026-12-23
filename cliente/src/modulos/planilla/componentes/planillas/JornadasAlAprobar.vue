<script setup lang="ts">
import { computed } from 'vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  avisosAlAprobar,
  consejoDeSinIdentificar,
  quedanSinCobrar,
  textoDeLasQueNoCobran,
} from '../../composables/planillas/jornadas-de-la-planilla';
import type { JornadasDeLaPlanilla } from '../../servicios/planillas.api';

/** Lo de las cuadrillas que detiene la aprobación o que conviene saber antes de aprobar. */
const props = defineProps<{ datos: JornadasDeLaPlanilla }>();
const avisos = computed(() => avisosAlAprobar(props.datos));
const sinCobrar = computed(() => quedanSinCobrar(props.datos));
</script>

<template>
  <section v-if="avisos.length" aria-label="Jornadas de cuadrilla" class="space-y-2">
    <p
      v-for="aviso in avisos"
      :key="aviso.texto"
      class="rounded-xl p-3 text-sm"
      :class="
        aviso.detiene
          ? 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200'
          : 'bg-trigo-300/30 dark:bg-trigo-500/10'
      "
      :role="aviso.detiene ? 'alert' : undefined"
    >
      {{ aviso.texto }}
    </p>
    <div v-if="sinCobrar.length" class="space-y-2 text-sm">
      <p class="font-medium">{{ textoDeLasQueNoCobran(datos.alAprobar) }}</p>
      <ul class="max-h-40 overflow-y-auto">
        <li v-for="jornada in sinCobrar" :key="jornada.jornadaId">
          {{ jornada.cuadrilla }}, {{ formatearFecha(jornada.fecha) }}: {{ jornada.personas }} persona(s)
        </li>
      </ul>
      <p class="text-tierra-600 dark:text-tierra-300">{{ consejoDeSinIdentificar(datos.alAprobar) }}</p>
    </div>
  </section>
</template>
