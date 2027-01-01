<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { columnasDeLaTarjeta, textoDeCelda } from '../../composables/reportes/celdas-de-reporte';
import { normalDe, rindioDe, tituloDeFila, tonoDe } from '../../composables/reportes/resumen-de-rendimiento';
import type { ColumnaDeReporte, FilaDeReporte } from '../../servicios/reportes.api';

/** Los lotes en el celular: cuánto rindió en grande, con su marca; la tarjeta entera lleva a la ficha. */
const props = defineProps<{ columnas: ColumnaDeReporte[]; filas: FilaDeReporte[] }>();
const sesion = usarSesion();
const conFicha = computed(() => sesion.puede('produccion.ordenes.ver'));
/** Lo que ya se dice arriba de la tarjeta no se repite abajo. */
const ARRIBA = new Set(['lote', 'fecha', 'resultado', 'real', 'normal', 'diferencia', 'medida', 'unidad']);
const detalles = (celdas: FilaDeReporte) =>
  columnasDeLaTarjeta(props.columnas, { celdas, esTotal: false }).filter(({ clave }) => !ARRIBA.has(clave));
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
          :to="conFicha ? { name: 'produccion.lotes.ficha', params: { ordenId: String(fila.ordenId) } } : undefined"
          class="font-semibold after:absolute after:inset-0 focus:outline-none"
          >{{ tituloDeFila(fila) }}</component
        >
        <InsigniaBase v-if="fila.resultado" :tono="tonoDe(fila)">{{ fila.resultado }}</InsigniaBase>
      </div>
      <p class="text-sm break-words text-tierra-600 dark:text-tierra-300">{{ fila.receta }}</p>
      <p class="mt-1 text-lg font-semibold break-words">{{ rindioDe(fila) }}</p>
      <p v-if="normalDe(fila)" class="text-sm">{{ normalDe(fila) }}</p>
      <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <template v-for="columna in detalles(fila).filter((c) => c.clave !== 'receta')" :key="columna.clave">
          <dt class="text-tierra-600 dark:text-tierra-300">{{ columna.titulo }}</dt>
          <dd class="text-right break-words tabular-nums">{{ conUnidad(columna, fila) }}</dd>
        </template>
      </dl>
    </li>
  </ul>
</template>
