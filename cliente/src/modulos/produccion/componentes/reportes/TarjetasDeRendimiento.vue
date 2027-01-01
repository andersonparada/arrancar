<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { columnasDeLaTarjeta, textoDeCelda } from '../../composables/reportes/celdas-de-reporte';
import {
  avisoDe,
  diferenciaDe,
  normalDe,
  rindioDe,
  tituloDeFila,
  tonoDe,
} from '../../composables/reportes/resumen-de-rendimiento';
import type { ColumnaDeReporte, FilaDeReporte } from '../../servicios/reportes.api';

/** Los lotes en el celular: cuánto rindió en grande, con su marca; la tarjeta entera lleva a la ficha. */
const props = defineProps<{ columnas: ColumnaDeReporte[]; filas: FilaDeReporte[]; totales: FilaDeReporte | null }>();
const sesion = usarSesion();
const conFicha = computed(() => sesion.puede('produccion.ordenes.ver'));
/** Lo que ya se dice arriba de la tarjeta no se repite abajo. */
const ARRIBA = new Set(['lote', 'fecha', 'resultado', 'real', 'normal', 'diferencia', 'medida', 'unidad']);
const detalles = (celdas: FilaDeReporte) =>
  columnasDeLaTarjeta(props.columnas, { celdas, esTotal: false }).filter(({ clave }) => !ARRIBA.has(clave));
const deDinero = computed(() => props.columnas.filter(({ clave }) => (props.totales?.[clave] ?? null) !== null));
const conUnidad = (columna: ColumnaDeReporte, celdas: FilaDeReporte): string =>
  columna.tipo === 'cantidad'
    ? `${textoDeCelda(columna, celdas[columna.clave])} ${celdas.unidad}`
    : textoDeCelda(columna, celdas[columna.clave]);
</script>

<template>
  <ul class="space-y-2 sm:hidden print:hidden" aria-label="Lote por lote">
    <li
      v-for="fila in filas"
      :key="String(fila.ordenId)"
      class="relative rounded-xl bg-white p-3 ring-1 ring-tierra-200/70 focus-within:ring-2 focus-within:ring-campo-500 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <component
          :is="conFicha ? RouterLink : 'span'"
          v-bind="conFicha ? { to: { name: 'produccion.lotes.ficha', params: { ordenId: String(fila.ordenId) } } } : {}"
          class="font-semibold after:absolute after:inset-0 focus:outline-none"
          >{{ tituloDeFila(fila) }}</component
        >
        <InsigniaBase v-if="fila.resultado" :tono="tonoDe(fila)">{{ fila.resultado }}</InsigniaBase>
      </div>
      <p class="text-sm break-words text-tierra-600 dark:text-tierra-300">{{ fila.receta }}</p>
      <p class="mt-1 text-lg font-semibold break-words">{{ rindioDe(fila) }}</p>
      <p v-if="normalDe(fila)" class="text-sm">{{ normalDe(fila) }}</p>
      <p v-if="diferenciaDe(fila)" class="text-sm">{{ diferenciaDe(fila) }}</p>
      <p v-if="avisoDe(fila)" class="mt-1 text-sm font-medium text-trigo-800 dark:text-trigo-200">
        {{ avisoDe(fila) }}
      </p>
      <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <template v-for="columna in detalles(fila).filter((c) => c.clave !== 'receta')" :key="columna.clave">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ columna.titulo }}</dt>
          <dd class="text-right break-words tabular-nums">{{ conUnidad(columna, fila) }}</dd>
          <dd v-if="columna.clave === 'salio' && fila.danado" class="col-span-2 text-right">{{ fila.danado }}</dd>
        </template>
        <dd v-if="fila.danado && fila.salio === null" class="col-span-2">{{ fila.danado }}</dd>
      </dl>
    </li>
    <li
      v-if="totales"
      class="rounded-xl bg-tierra-100 p-3 ring-1 ring-tierra-200/70 dark:bg-tierra-700 dark:ring-tierra-700"
    >
      <p class="mb-1 font-semibold">Totales</p>
      <dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <template v-for="columna in deDinero" :key="columna.clave">
          <dt>{{ columna.titulo }}</dt>
          <dd class="text-right font-semibold break-words tabular-nums">
            {{ textoDeCelda(columna, totales[columna.clave]) }}
          </dd>
        </template>
      </dl>
    </li>
  </ul>
</template>
