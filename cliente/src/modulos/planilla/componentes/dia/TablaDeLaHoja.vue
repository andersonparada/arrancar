<script setup lang="ts">
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { CLAVE_DE_LA_HOJA, RENGLONES_EN_BLANCO } from '../../composables/hoja-semanal/hoja-semanal';
import type { CuadrillaParaElDia, PersonaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

defineProps<{
  cuadrilla: CuadrillaParaElDia;
  dias: { fecha: string; titulo: string }[];
  personas: PersonaDeLaPantalla[];
}>();
const celda = 'border border-tierra-400 px-2 py-2';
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
          <th v-for="dia in dias" :key="dia.fecha" scope="col" :class="celda" class="w-16">{{ dia.titulo }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="persona in personas" :key="persona.trabajadorId">
          <th scope="row" :class="celda" class="text-left font-normal">{{ persona.nombre }} · {{ persona.codigo }}</th>
          <td v-for="dia in dias" :key="dia.fecha" :class="celda"></td>
        </tr>
        <tr v-for="n in RENGLONES_EN_BLANCO" :key="`blanco-${n}`">
          <td :class="celda">&nbsp;</td>
          <td v-for="dia in dias" :key="dia.fecha" :class="celda"></td>
        </tr>
      </tbody>
    </table>
    <p>{{ CLAVE_DE_LA_HOJA }}</p>
    <p>Labor, lugar y cantidad de cada día:</p>
    <div v-for="dia in dias" :key="dia.fecha" class="border-b border-tierra-400 pb-6">{{ dia.titulo }}</div>
  </div>
</template>
