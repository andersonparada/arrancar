<script setup lang="ts">
import { computed } from 'vue';
import { Coins, Wheat } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { nombreDeOrigen } from '../../composables/labores/costos-del-ciclo';
import type { usarCostosDelCiclo } from '../../composables/labores/usar-costos-del-ciclo';

/** La pestaña Costos: el costo real del ciclo, lo que suma cada origen y cada fila del auxiliar (nunca se borra: anular suma una fila contraria). */
const props = defineProps<{ auxiliar: ReturnType<typeof usarCostosDelCiclo> }>();
const { costos, cargando, totales } = props.auxiliar;
const hayAvisoDeRenta = computed(() => costos.value.avisos?.some((a) => a.codigo === 'renta_en_especie_sin_devengar'));
</script>

<template>
  <div v-if="costos.avisos?.length" class="mb-4 space-y-2" role="region" aria-label="Avisos del costo">
    <p
      v-for="aviso in costos.avisos"
      :key="aviso.mensaje"
      class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      role="note"
    >
      {{ aviso.mensaje }}
    </p>
    <span v-if="hayAvisoDeRenta" v-permiso="'cultivos.asignaciones.crear'" class="inline-block">
      <RouterLink :to="{ name: 'cultivos.renta-en-especie' }" class="contents">
        <BotonBase variante="secundario" pequeno :icono="Wheat">Devengar la renta en especie</BotonBase>
      </RouterLink>
    </span>
  </div>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!costos.filas.length"
    :icono="Coins"
    titulo="Todavía no hay costos"
    descripcion="Cada labor con jornales que se registre en este ciclo suma aquí su costo."
  />
  <div v-else class="space-y-4">
    <TarjetaBase>
      <p class="text-xs text-tierra-500">Costo real del ciclo</p>
      <p class="text-2xl font-semibold tabular-nums">{{ formatearMonto(costos.costoReal) }}</p>
      <dl class="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div v-for="total in totales" :key="total.origen" class="flex justify-between gap-2">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ total.nombre }}</dt>
          <dd class="tabular-nums">{{ formatearMonto(total.total) }}</dd>
        </div>
      </dl>
    </TarjetaBase>
    <ul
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
