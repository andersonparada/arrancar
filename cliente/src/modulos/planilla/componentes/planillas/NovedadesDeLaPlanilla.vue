<script setup lang="ts">
import { computed } from 'vue';
import { CalendarX, Gift, Grid3x3, Percent, Sun, X } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Intercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { novedadesVigentes, textoDeNovedad } from '../../composables/novedades/texto-de-novedad';
import type { Novedad } from '../../servicios/novedades.api';
import { faltasPorJustificar } from '../../composables/faltas/justificacion-de-falta';
import BotonDeJustificar from '../faltas/BotonDeJustificar.vue';
import EtiquetaDeCuadrilla from '../novedades/EtiquetaDeCuadrilla.vue';
import ExcelDeNovedades from './ExcelDeNovedades.vue';

/**
 * Las novedades del período: lo que se capturó de cada persona. En borrador se capturan en la grilla, el pago de aguinaldo o
 * Bono 14 se registra aparte (lleva el período que paga) y se anulan una a una.
 */
const props = defineProps<{
  planillaId: string;
  novedades: Novedad[];
  nombreDeLaPersona: (trabajadorId: string) => string;
  puedeCapturar: boolean;
  puedeAnular: boolean;
  puedePagarPrestaciones: boolean;
  puedeAnotarDescanso: boolean;
  puedeAnotarComision: boolean;
  excel: Intercambio;
  veMontos: boolean;
}>();
const emit = defineEmits<{
  anular: [novedad: Novedad];
  justificar: [falta: Novedad];
  pagarPrestacion: [];
  anotarDescanso: [];
  anotarComision: [];
}>();
const porJustificar = computed(() => new Set(faltasPorJustificar(props.novedades).map((falta) => falta.id)));

const vigentes = computed(() => novedadesVigentes(props.novedades, props.nombreDeLaPersona));
const cifra = (valor: string | null): string => (valor === null ? '' : formatearCantidad(valor));
</script>

<template>
  <div class="space-y-3">
    <RouterLink
      v-if="puedeCapturar"
      :to="{ name: 'planilla.planillas.novedades', params: { planillaId } }"
      class="inline-flex items-center gap-2 rounded-lg bg-campo-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-campo-800 dark:bg-campo-600"
    >
      <Grid3x3 class="size-4" aria-hidden="true" />
      Capturar novedades
    </RouterLink>
    <BotonBase v-if="puedePagarPrestaciones" variante="secundario" :icono="Gift" @click="emit('pagarPrestacion')">
      Pago de aguinaldo o Bono 14
    </BotonBase>
    <BotonBase v-if="puedeAnotarDescanso" variante="secundario" :icono="Sun" @click="emit('anotarDescanso')">
      Trabajo en descanso o asueto
    </BotonBase>
    <BotonBase v-if="puedeAnotarComision" variante="secundario" :icono="Percent" @click="emit('anotarComision')">
      Anotar comisión
    </BotonBase>
    <ExcelDeNovedades :excel="excel" :puede-importar="puedeCapturar && veMontos" :puede-exportar="veMontos" />
    <EstadoVacio
      v-if="!vigentes.length"
      :icono="CalendarX"
      titulo="Sin novedades en este período"
      descripcion="Un sueldo fijo no necesita novedades. Para jornales, horas extra, destajos o faltas, capture lo que pasó en cada día."
    />
    <ul
      v-else
      class="divide-y divide-tierra-100 rounded-2xl bg-white ring-1 ring-tierra-200/70 dark:divide-tierra-700 dark:bg-tierra-800/60 dark:ring-tierra-700"
    >
      <li v-for="novedad in vigentes" :key="novedad.id" class="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 text-sm">
        <span class="w-20 shrink-0 text-tierra-500">{{ formatearFecha(novedad.fecha) }}</span>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">{{ nombreDeLaPersona(novedad.trabajadorId) }}</span>
          <span class="block text-tierra-600 dark:text-tierra-300">
            {{ textoDeNovedad(novedad, novedad.clase === 'monto' ? formatearMonto : cifra) }}
          </span>
          <EtiquetaDeCuadrilla v-if="novedad.jornadaDeCuadrillaId" :jornada-id="novedad.jornadaDeCuadrillaId" />
        </span>
        <BotonDeJustificar
          v-if="porJustificar.has(novedad.id)"
          :falta="novedad"
          :nombre="nombreDeLaPersona(novedad.trabajadorId)"
          @justificar="emit('justificar', novedad)"
        />
        <BotonBase
          v-if="puedeAnular && !novedad.jornadaDeCuadrillaId && novedad.origen !== 'dia_de_cuadrilla'"
          variante="fantasma"
          pequeno
          :icono="X"
          :aria-label="`Anular la novedad de ${nombreDeLaPersona(novedad.trabajadorId)} del ${formatearFecha(novedad.fecha)}`"
          @click="emit('anular', novedad)"
        />
      </li>
    </ul>
  </div>
</template>
