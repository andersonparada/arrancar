<script setup lang="ts">
import { computed } from 'vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { avanceDeLevante, textoDeProyeccion } from '../../composables/pesos/avance-de-levante';
import type { HistorialDePesosDeLote } from '../../servicios/pesajes-de-lote.api';

/** El avance real del lote contra las metas del plan: peso promedio, ganancia diaria y hacia cuándo llega. */
const props = defineProps<{ historial: HistorialDePesosDeLote; mostrar: (kilos: number | string | null) => string }>();

const avance = computed(() => avanceDeLevante(props.historial));
const proyeccion = computed(() => textoDeProyeccion(props.historial.proyeccion));
</script>

<template>
  <div class="space-y-3">
    <div v-if="avance.pesoMetaKg !== null">
      <div class="flex items-baseline justify-between gap-2 text-sm">
        <span
          >Peso promedio: <strong>{{ mostrar(avance.pesoPromedioKg) }}</strong></span
        >
        <span class="text-tierra-600 dark:text-tierra-300">Meta: {{ mostrar(avance.pesoMetaKg) }}</span>
      </div>
      <div
        class="mt-1.5 h-3 overflow-hidden rounded-full bg-tierra-200 dark:bg-tierra-700"
        role="progressbar"
        aria-label="Avance hacia el peso meta"
        :aria-valuenow="avance.porcentajeDeLaMeta ?? 0"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div
          class="h-full rounded-full bg-campo-600 dark:bg-campo-400"
          :style="{ width: `${avance.porcentajeDeLaMeta ?? 0}%` }"
        />
      </div>
      <p class="mt-1 text-xs text-tierra-600 dark:text-tierra-300">
        <template v-if="avance.porcentajeDeLaMeta !== null"
          >{{ avance.porcentajeDeLaMeta }} % de la meta de peso.</template
        >
        <template v-else>Todavía no hay pesajes del lote.</template>
      </p>
    </div>
    <p v-if="avance.gdpRealKg !== null || avance.gdpMetaKg !== null" class="flex flex-wrap items-center gap-2 text-sm">
      Ganancia diaria: <strong>{{ avance.gdpRealKg === null ? '—' : mostrar(avance.gdpRealKg) }} por día</strong>
      <span v-if="avance.gdpMetaKg !== null" class="text-tierra-600 dark:text-tierra-300"
        >(meta {{ mostrar(avance.gdpMetaKg) }})</span
      >
      <InsigniaBase v-if="avance.gdpPorDebajo === true" tono="rojo">Por debajo de la meta</InsigniaBase>
      <InsigniaBase v-else-if="avance.gdpPorDebajo === false" tono="campo">Al ritmo de la meta</InsigniaBase>
    </p>
    <p v-if="proyeccion" class="text-sm">{{ proyeccion }}</p>
  </div>
</template>
