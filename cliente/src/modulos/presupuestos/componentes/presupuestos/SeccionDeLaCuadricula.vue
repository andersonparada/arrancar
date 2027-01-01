<script setup lang="ts">
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { detalleDeFila, totalDeFila, type Fila, type Seccion } from '../../composables/presupuestos/filas';
import { TITULOS_DE_MEDIDA } from '../../composables/presupuestos/medidas';
import type { Renglon } from '../../servicios/presupuestos.api';
import AccionesDeFila from './AccionesDeFila.vue';
import CasillaDeMes from './CasillaDeMes.vue';

/** Las filas de una medida y su total por mes. */
defineProps<{ seccion: Seccion; meses: string[]; editable: boolean; cambiable: boolean }>();
const emit = defineEmits<{
  escribir: [fila: Fila, mes: string, texto: string];
  cambiarRenglon: [renglon: Renglon];
  cambiar: [fila: Fila];
  quitar: [fila: Fila];
}>();
const FIJA = 'sticky left-0 z-10 bg-white px-3 py-1.5 text-left dark:bg-tierra-900';
</script>

<template>
  <tbody class="divide-y divide-tierra-100 dark:divide-tierra-800">
    <tr>
      <th :class="FIJA" scope="rowgroup" class="pt-3 text-sm font-semibold">{{ TITULOS_DE_MEDIDA[seccion.mide] }}</th>
      <td :colspan="meses.length + 1" />
    </tr>
    <tr v-for="fila in seccion.filas" :key="fila.clave">
      <th :class="FIJA" scope="row" class="min-w-52 font-normal">
        <div class="flex items-center justify-between gap-2">
          <span class="text-sm">
            {{ fila.rubroNombre }}
            <span v-if="detalleDeFila(fila)" class="block text-xs text-tierra-500">{{ detalleDeFila(fila) }}</span>
          </span>
          <AccionesDeFila
            v-if="editable"
            :nombre="fila.rubroNombre"
            @cambiar="emit('cambiar', fila)"
            @quitar="emit('quitar', fila)"
          />
        </div>
      </th>
      <td v-for="mes in meses" :key="mes" class="min-w-28 px-1 align-top">
        <CasillaDeMes
          :fila="fila"
          :mes="mes"
          :editable="editable"
          :cambiable="cambiable"
          @escribir="emit('escribir', fila, mes, $event)"
          @cambiar-renglon="emit('cambiarRenglon', $event)"
        />
      </td>
      <td class="px-3 text-right text-sm font-medium tabular-nums whitespace-nowrap">
        {{ formatearMonto(totalDeFila(fila)) }}
      </td>
    </tr>
    <tr class="bg-tierra-50 text-sm font-semibold tabular-nums dark:bg-tierra-800">
      <th class="sticky left-0 z-10 bg-tierra-50 px-3 py-2 text-left dark:bg-tierra-800" scope="row">
        Total de {{ TITULOS_DE_MEDIDA[seccion.mide].toLowerCase() }}
      </th>
      <td v-for="mes in meses" :key="mes" class="px-3 text-right whitespace-nowrap">
        {{ formatearMonto(seccion.totalPorMes[mes] ?? '0') }}
      </td>
      <td class="px-3 text-right whitespace-nowrap">{{ formatearMonto(seccion.total) }}</td>
    </tr>
  </tbody>
</template>
