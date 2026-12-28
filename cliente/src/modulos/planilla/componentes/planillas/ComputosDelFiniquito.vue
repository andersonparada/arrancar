<script setup lang="ts">
import { computed } from 'vue';
import { Calculator } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  computosPorRecibo,
  filasDelComputo,
  leyendaDeLaSuspension,
  leyendaDelPeriodoSaldado,
  tituloDelComputo,
} from '../../composables/planillas/edicion-de-finiquito';
import type { ComputoDeFiniquito, Recibo } from '../../servicios/planillas.api';

/**
 * La pestaña «Cómputo» de un finiquito: por cada persona, cómo salió cada prestación (días, ventana del promedio, salario
 * usado, lo ya pagado y lo que se paga). Sin `montos.ver` quedan los días y las fechas, sin dinero.
 */
const props = defineProps<{ recibos: Recibo[]; computos: ComputoDeFiniquito[]; estado: string }>();

const personas = computed(() => {
  const porRecibo = computosPorRecibo(props.computos);
  return props.recibos
    .filter((recibo) => porRecibo.has(recibo.id))
    .map((recibo) => ({ recibo, computos: porRecibo.get(recibo.id) ?? [] }))
    .sort((a, b) => a.recibo.nombreDelTrabajador.localeCompare(b.recibo.nombreDelTrabajador, 'es'));
});
</script>

<template>
  <EstadoVacio
    v-if="!personas.length"
    :icono="Calculator"
    titulo="Todavía no hay cómputo"
    :descripcion="
      estado === 'borrador'
        ? 'El cómputo de cada prestación aparece al calcular la planilla.'
        : 'Ninguna relación del rango tuvo prestaciones que liquidar.'
    "
  />
  <ul v-else class="space-y-4">
    <li v-for="persona in personas" :key="persona.recibo.id">
      <h3 class="mb-2 font-medium">{{ persona.recibo.nombreDelTrabajador }}</h3>
      <ul class="space-y-3">
        <li
          v-for="computo in persona.computos"
          :key="`${computo.prestacion}-${computo.periodoDePrestacion}`"
          class="rounded-2xl bg-white p-4 ring-1 ring-tierra-200/70 dark:bg-tierra-800/60 dark:ring-tierra-700"
        >
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="mr-auto text-sm font-semibold">{{ tituloDelComputo(computo) }}</h4>
            <InsigniaBase v-if="computo.cerradoAlCorte" tono="trigo">Período saldado</InsigniaBase>
            <span v-if="computo.monto !== null" class="font-semibold tabular-nums">
              {{ formatearMonto(computo.monto) }}
            </span>
          </div>
          <p
            v-if="leyendaDelPeriodoSaldado(computo)"
            class="mt-2 rounded-xl bg-trigo-300/30 p-2 text-xs dark:bg-trigo-500/10"
            role="note"
          >
            {{ leyendaDelPeriodoSaldado(computo) }}
          </p>
          <dl class="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
            <div v-for="fila in filasDelComputo(computo)" :key="fila.etiqueta" class="flex justify-between gap-3">
              <dt class="text-tierra-500">{{ fila.etiqueta }}</dt>
              <dd class="text-right tabular-nums">{{ fila.valor }}</dd>
            </div>
          </dl>
          <p v-if="leyendaDeLaSuspension(computo)" class="mt-2 text-xs text-tierra-500">
            {{ leyendaDeLaSuspension(computo) }}
          </p>
        </li>
      </ul>
    </li>
  </ul>
</template>
