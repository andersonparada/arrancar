<script setup lang="ts">
import { computed, useId } from 'vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  cuentaDelDescanso,
  totalesDelDescanso,
  type TrabajoEnDescanso,
} from '../../composables/planillas/trabajo-en-descanso';

/** Antes de aprobar: a quién se le paga trabajo en descanso o asueto, qué día y con cuánto recargo. */
const props = defineProps<{ trabajos: TrabajoEnDescanso[] }>();
const totales = computed(() => totalesDelDescanso(props.trabajos));
const idDelTitulo = useId();
</script>

<template>
  <section v-if="trabajos.length" class="space-y-2 text-sm" :aria-labelledby="idDelTitulo">
    <h3 :id="idDelTitulo" class="font-semibold">Trabajo en descanso o asueto ({{ trabajos.length }})</h3>
    <ul class="max-h-48 divide-y divide-tierra-100 overflow-y-auto dark:divide-tierra-700" tabindex="0">
      <li v-for="trabajo in trabajos" :key="trabajo.lineaId" class="flex items-start justify-between gap-3 py-1.5">
        <span class="min-w-0">
          <span class="block font-medium">
            {{ trabajo.persona }}<template v-if="trabajo.fecha"> · {{ formatearFecha(trabajo.fecha) }}</template>
          </span>
          <span class="block text-tierra-600 dark:text-tierra-300">{{ cuentaDelDescanso(trabajo) }}</span>
        </span>
        <span v-if="trabajo.total !== null" class="shrink-0 tabular-nums">{{ formatearMonto(trabajo.total) }}</span>
      </li>
    </ul>
    <p v-if="totales.total !== null">
      En total {{ formatearMonto(totales.total)
      }}<template v-if="totales.recargo !== null">, de ellos {{ formatearMonto(totales.recargo) }} de recargo</template
      >.
    </p>
  </section>
</template>
