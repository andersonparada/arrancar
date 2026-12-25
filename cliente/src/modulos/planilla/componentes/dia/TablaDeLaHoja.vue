<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  CLAVE_DE_LA_HOJA,
  EJEMPLO_DE_LA_HOJA,
  RENGLONES_DE_LABORES,
  RENGLONES_EN_BLANCO,
} from '../../composables/hoja-semanal/hoja-semanal';
import type { CuadrillaParaElDia, PersonaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

defineProps<{
  cuadrilla: CuadrillaParaElDia;
  dias: { fecha: string; titulo: string }[];
  personas: PersonaDeLaPantalla[];
}>();
const celda = 'border border-tierra-400 px-2 py-2';
const COLUMNAS_DE_LABOR = ['Labor', 'Lugar', 'Unidad'];
</script>

<template>
  <div class="space-y-2 overflow-x-auto text-sm print:overflow-visible print:text-black">
    <p class="font-semibold">
      {{ cuadrilla.nombre }} · {{ cuadrilla.localidadNombre }} · del {{ formatearFecha(dias[0]!.fecha) }} al
      {{ formatearFecha(dias.at(-1)!.fecha) }}
    </p>
    <table class="w-full border-collapse">
      <thead>
        <tr>
          <th scope="col" :class="celda" class="text-left">Persona</th>
          <th v-for="dia in dias" :key="dia.fecha" scope="col" :class="celda" class="w-28 min-w-28">
            {{ dia.titulo }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="persona in personas" :key="persona.trabajadorId">
          <th scope="row" :class="celda" class="text-left font-normal">{{ persona.nombre }} · {{ persona.codigo }}</th>
          <td v-for="dia in dias" :key="dia.fecha" :class="celda" class="h-12"></td>
        </tr>
        <tr v-for="n in RENGLONES_EN_BLANCO" :key="`blanco-${n}`">
          <td :class="celda">&nbsp;</td>
          <td v-for="dia in dias" :key="dia.fecha" :class="celda" class="h-12"></td>
        </tr>
      </tbody>
    </table>
    <p>{{ CLAVE_DE_LA_HOJA }}</p>
    <p class="font-semibold">{{ EJEMPLO_DE_LA_HOJA }}</p>
    <table class="w-full border-collapse break-inside-avoid">
      <caption class="text-left">
        Labores de la semana
      </caption>
      <thead>
        <tr>
          <th scope="col" :class="celda" class="w-12">No.</th>
          <th v-for="columna in COLUMNAS_DE_LABOR" :key="columna" scope="col" :class="celda" class="text-left">
            {{ columna }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="n in RENGLONES_DE_LABORES" :key="n">
          <th scope="row" :class="celda" class="font-normal">{{ n }}</th>
          <td v-for="columna in COLUMNAS_DE_LABOR" :key="columna" :class="celda"></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
