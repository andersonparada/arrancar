<script setup lang="ts">
import { Coins } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { nombreDeOrigen, textoDeLaVariacion } from '../../composables/labores/costos-del-ciclo';
import type { usarCostosDelCiclo } from '../../composables/labores/usar-costos-del-ciclo';
import AvisosDelCosto from './AvisosDelCosto.vue';
import CifrasDeLoGastado from './CifrasDeLoGastado.vue';
import CostoConLoEstimado from './CostoConLoEstimado.vue';

/** La pestaña Costos: el costo real del ciclo, lo que suma cada origen y cada fila del auxiliar (nunca se borra: anular suma una fila contraria). */
const props = defineProps<{ auxiliar: ReturnType<typeof usarCostosDelCiclo> }>();
const { costos, cargando, totales } = props.auxiliar;
const { visibles, cuantosOcultos } = props.auxiliar.avisos;
</script>

<template>
  <AvisosDelCosto
    :avisos="visibles"
    :ocultos="cuantosOcultos"
    @ocultar="auxiliar.avisos.ocultar"
    @mostrar="auxiliar.avisos.mostrarOcultos"
  />
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!costos.filas.length && !costos.manoDeObraEstimada && !costos.manoDeObraEnVariacion"
    :icono="Coins"
    titulo="Todavía no hay costos"
    descripcion="Cada labor con jornales que se registre en este ciclo suma aquí su costo."
  />
  <div v-else class="space-y-4">
    <p v-if="costos.manoDeObraEnVariacion" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10">
      {{ textoDeLaVariacion(costos.manoDeObraEnVariacion) }}
    </p>
    <CostoConLoEstimado v-if="costos.manoDeObraEstimada" :costos="costos" :estimada="costos.manoDeObraEstimada" />
    <TarjetaBase v-if="costos.filas.length">
      <!-- Con lo estimado arriba, la cifra ya está dicha: aquí solo de dónde sale. -->
      <CifrasDeLoGastado :costos="costos" />
      <dl class="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div v-for="total in totales" :key="total.origen" class="flex justify-between gap-2">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ total.nombre }}</dt>
          <dd class="tabular-nums">{{ formatearMonto(total.total) }}</dd>
        </div>
      </dl>
    </TarjetaBase>
    <ul
      v-if="costos.filas.length"
      class="divide-y divide-tierra-200 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
      aria-label="Detalle de los costos"
    >
      <li v-for="fila in costos.filas" :key="fila.id" class="flex items-start justify-between gap-3 p-3 text-sm">
        <div class="min-w-0">
          <p class="font-medium">{{ nombreDeOrigen(fila.origen) }}{{ fila.esReversa ? ' (reversa)' : '' }}</p>
          <p class="text-xs text-tierra-500">
            {{ formatearFecha(fila.fecha) }}<template v-if="fila.rubroNombre"> · {{ fila.rubroNombre }}</template>
          </p>
        </div>
        <span class="shrink-0 tabular-nums" :class="{ 'text-red-700 dark:text-red-400': fila.monto.startsWith('-') }">
          {{ formatearMonto(fila.monto) }}
        </span>
      </li>
    </ul>
  </div>
</template>
