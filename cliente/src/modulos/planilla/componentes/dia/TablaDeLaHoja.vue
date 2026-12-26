<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  CLAVE_DE_LA_HOJA,
  EJEMPLO_DE_LA_HOJA,
  RENGLONES_DE_LABORES,
  RENGLONES_EN_BLANCO,
  type DiaDeLaHoja,
} from '../../composables/hoja-semanal/hoja-semanal';
import type { CuadrillaParaElDia, PersonaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

defineProps<{
  cuadrilla: CuadrillaParaElDia;
  dias: DiaDeLaHoja[];
  personas: PersonaDeLaPantalla[];
}>();
const celda = 'border border-tierra-400 px-2 py-2';
/** Las labores van apretadas para que quepan en la primera hoja, antes de la gente. */
const celdaDeLabor = 'border border-tierra-400 px-2 py-0.5';
const COLUMNAS_DE_LABOR = ['Labor', 'Lugar', 'Unidad'];
</script>

<template>
  <div class="space-y-2 overflow-x-auto text-sm print:overflow-visible print:text-black">
    <p class="font-semibold">
      {{ cuadrilla.nombre }} · {{ cuadrilla.localidadNombre }} · del {{ formatearFecha(dias[0]!.fecha) }} al
      {{ formatearFecha(dias.at(-1)!.fecha) }}
    </p>
    <p>{{ CLAVE_DE_LA_HOJA }}</p>
    <p class="font-semibold">{{ EJEMPLO_DE_LA_HOJA }}</p>
    <table class="w-full border-collapse break-inside-avoid">
      <caption class="text-left">
        Labores de la semana
      </caption>
      <thead>
        <tr>
          <th scope="col" :class="celdaDeLabor" class="w-12">No.</th>
          <th v-for="columna in COLUMNAS_DE_LABOR" :key="columna" scope="col" :class="celdaDeLabor" class="text-left">
            {{ columna }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="n in RENGLONES_DE_LABORES" :key="n">
          <th scope="row" :class="celdaDeLabor" class="font-normal">{{ n }}</th>
          <td v-for="columna in COLUMNAS_DE_LABOR" :key="columna" :class="celdaDeLabor" class="h-6"></td>
        </tr>
      </tbody>
    </table>
    <table class="w-full border-collapse">
      <thead>
        <!-- El encabezado de la tabla se repite en cada página impresa: así ninguna hoja suelta queda sin semana. -->
        <tr class="hidden print:table-row">
          <th :colspan="dias.length + 1" scope="colgroup" :class="celda" class="text-left">
            {{ cuadrilla.nombre }} · {{ cuadrilla.localidadNombre }} · del {{ formatearFecha(dias[0]!.fecha) }} al
            {{ formatearFecha(dias.at(-1)!.fecha) }}
          </th>
        </tr>
        <tr>
          <th scope="col" :class="celda" class="text-left">Persona</th>
          <th v-for="dia in dias" :key="dia.fecha" scope="col" :class="celda" class="w-28 min-w-28">
            {{ dia.titulo }}
            <span v-if="dia.marca" class="block text-xs font-normal">{{ dia.marca }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="persona in personas" :key="persona.trabajadorId" class="break-inside-avoid">
          <th scope="row" :class="celda" class="text-left font-normal">{{ persona.nombre }} · {{ persona.codigo }}</th>
          <td v-for="dia in dias" :key="dia.fecha" :class="celda" class="h-12"></td>
        </tr>
        <tr v-for="n in RENGLONES_EN_BLANCO" :key="`blanco-${n}`" class="break-inside-avoid">
          <td :class="celda">&nbsp;</td>
          <td v-for="dia in dias" :key="dia.fecha" :class="celda" class="h-12"></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
